package courses

import (
	"fmt"
	"regexp"
	"strings"
)

// The terminal command policy is defense in depth, not the security boundary.
// Every command runs in a disposable, network-isolated sandbox that is rebuilt
// from the learner's workspace for each command; that isolation is what makes
// execution safe. The policy exists to refuse commands that make no sense in
// the course (privilege escalation, package managers, remote access, container
// and system administration) with a clear message instead of an opaque failure.
//
// It inspects the word in command position of every pipeline segment, list
// element, subshell and command substitution. It cannot see through eval or
// `bash -c "…"` strings, which is why the sandbox, not this list, is trusted.

const MaxShellCommandLength = 4000

var deniedShellCommands = map[string]string{}

func init() {
	groups := map[string][]string{
		"privilege escalation is not available in the course sandbox":    {"sudo", "su", "doas", "pkexec", "chroot", "unshare", "nsenter", "setpriv", "capsh"},
		"remote access and network tools are not available":              {"ssh", "scp", "sftp", "rsync", "nc", "ncat", "netcat", "socat", "telnet", "ftp", "wget", "nmap", "tcpdump", "traceroute", "ping", "ip", "ifconfig", "iptables", "nft"},
		"package managers are not available":                             {"apt", "apt-get", "aptitude", "dpkg", "snap", "pip", "pip3", "pipx", "npm", "npx", "yarn", "pnpm", "cargo", "gem", "brew", "yum", "dnf", "apk"},
		"container and system administration commands are not available": {"docker", "podman", "kubectl", "systemctl", "service", "reboot", "shutdown", "poweroff", "halt", "init", "mount", "umount", "modprobe", "insmod", "rmmod", "passwd", "chpasswd", "useradd", "userdel", "usermod", "groupadd", "visudo", "crontab", "at"},
		"debuggers and tracers are not available":                        {"gdb", "strace", "ltrace"},
	}
	for reason, names := range groups {
		for _, name := range names {
			deniedShellCommands[name] = reason
		}
	}
}

// wrapper commands run the command that follows them.
var shellWrappers = map[string]bool{"command": true, "builtin": true, "exec": true, "env": true, "nohup": true, "timeout": true, "nice": true, "xargs": true, "time": true, "stdbuf": true, "setsid": true, "watch": true}

// keywords after which another command begins.
var shellOpeningKeywords = map[string]bool{"if": true, "then": true, "else": true, "elif": true, "while": true, "until": true, "do": true, "!": true, "{": true, "function": true, "coproc": true}

var shellAssignment = regexp.MustCompile(`^[A-Za-z_][A-Za-z0-9_]*(\[[^\]]*\])?\+?=`)
var shellPureRedirect = regexp.MustCompile(`^[0-9]*(<<<|<<-|<<|<>|>>|>\||&>>|&>|<|>)$`)
var shellFdDup = regexp.MustCompile(`^[0-9]*[<>]&[0-9-]*$`)
var shellAttachedRedirect = regexp.MustCompile(`^[0-9]*(<<<|<<-|<<|<>|>>|>\||&>>|&>|<|>)(.+)$`)
var shellTimeoutValue = regexp.MustCompile(`^[0-9.]+[smhd]?$`)
var shellNiceValue = regexp.MustCompile(`^-?[0-9]+$`)

func ValidateShellCommand(command string) error {
	if strings.TrimSpace(command) == "" {
		return fmt.Errorf("enter a command")
	}
	if len(command) > MaxShellCommandLength {
		return fmt.Errorf("commands are limited to %d characters", MaxShellCommandLength)
	}
	if strings.ContainsRune(command, 0) {
		return fmt.Errorf("commands cannot contain NUL bytes")
	}
	return checkShellSegment(command, shellFunctionNames(command), 0)
}

var shellFunctionDef = regexp.MustCompile(`(?:^|[;&|(){}\s])(?:function\s+)?([A-Za-z_][A-Za-z0-9_.:-]*)\s*\(\s*\)`)
var shellFunctionKeyword = regexp.MustCompile(`(?:^|[;&|(){}\s])function\s+([A-Za-z_][A-Za-z0-9_.:-]*)`)

func shellFunctionNames(command string) map[string]bool {
	names := map[string]bool{}
	for _, m := range shellFunctionDef.FindAllStringSubmatch(command, -1) {
		names[m[1]] = true
	}
	for _, m := range shellFunctionKeyword.FindAllStringSubmatch(command, -1) {
		names[m[1]] = true
	}
	return names
}

type heredoc struct {
	delimiter string
	strip     bool
}

// checkShellSegment walks a command string and validates the word in every
// command position. Nested command substitutions are validated recursively.
func checkShellSegment(text string, functions map[string]bool, depth int) error {
	if depth > 6 {
		return fmt.Errorf("commands are nested too deeply")
	}
	runes := []rune(text)
	expect := true    // the next word is in command position
	wrapped := ""     // the previous command word was this wrapper
	skipNext := false // the next word is a redirection target or here-document delimiter
	var pending []heredoc
	pendingOp := ""
	var word strings.Builder
	inWord := false

	flush := func() error {
		if !inWord {
			return nil
		}
		w := word.String()
		word.Reset()
		inWord = false
		if skipNext {
			skipNext = false
			if strings.HasPrefix(pendingOp, "<<") && pendingOp != "<<<" {
				delimiter := strings.Trim(w, `'"\`)
				pending = append(pending, heredoc{delimiter: delimiter, strip: pendingOp == "<<-"})
			}
			pendingOp = ""
			return nil
		}
		if m := shellPureRedirect.FindStringSubmatch(w); m != nil {
			skipNext = true
			pendingOp = m[1]
			return nil
		}
		if shellFdDup.MatchString(w) {
			return nil
		}
		if m := shellAttachedRedirect.FindStringSubmatch(w); m != nil {
			// A redirection with its target attached, such as >out.txt or 2>/dev/null.
			if m[1] == "<<" || m[1] == "<<-" {
				pending = append(pending, heredoc{delimiter: strings.Trim(m[2], `'"\`), strip: m[1] == "<<-"})
			}
			return nil
		}
		if wrapped != "" && !expect {
			// Arguments of a wrapper such as env, timeout or xargs: flags, NAME=value
			// pairs and durations are skipped until the wrapped command appears.
			if strings.HasPrefix(w, "-") || shellAssignment.MatchString(w) || (wrapped == "timeout" && shellTimeoutValue.MatchString(w)) || (wrapped == "nice" && shellNiceValue.MatchString(w)) {
				return nil
			}
			expect = true
			wrapped = ""
		}
		if !expect {
			return nil
		}
		if shellAssignment.MatchString(w) {
			return nil
		}
		if shellOpeningKeywords[w] {
			return nil
		}
		switch w {
		case "for", "case", "select", "in", "esac", "fi", "done", "}", "[[", "]]":
			expect = false
			return nil
		}
		name := w
		if i := strings.LastIndexByte(name, '/'); i >= 0 {
			name = name[i+1:]
		}
		if functions[w] {
			expect = false
			return nil
		}
		if reason, denied := deniedShellCommands[name]; denied {
			return fmt.Errorf("%s: %s", name, reason)
		}
		if name == "curl" {
			expect = false
			return nil
		}
		expect = false
		if shellWrappers[name] {
			wrapped = name
		}
		return nil
	}

	separate := func() error {
		if err := flush(); err != nil {
			return err
		}
		expect = true
		wrapped = ""
		skipNext = false
		return nil
	}

	for i := 0; i < len(runes); i++ {
		c := runes[i]
		switch {
		case c == '\\' && i+1 < len(runes):
			inWord = true
			if runes[i+1] != '\n' {
				word.WriteRune(c)
				word.WriteRune(runes[i+1])
			}
			i++
		case c == '\'':
			inWord = true
			j := i + 1
			for j < len(runes) && runes[j] != '\'' {
				word.WriteRune(runes[j])
				j++
			}
			i = j
		case c == '"':
			inWord = true
			j := i + 1
			for j < len(runes) && runes[j] != '"' {
				if runes[j] == '\\' && j+1 < len(runes) {
					j += 2
					continue
				}
				if runes[j] == '$' && j+1 < len(runes) && runes[j+1] == '(' {
					inner, end := matchParen(runes, j+1)
					if err := checkShellSegment(inner, functions, depth+1); err != nil {
						return err
					}
					j = end
				} else if runes[j] == '`' {
					end := j + 1
					for end < len(runes) && runes[end] != '`' {
						end++
					}
					if err := checkShellSegment(string(runes[j+1:min(end, len(runes))]), functions, depth+1); err != nil {
						return err
					}
					j = end
				} else {
					word.WriteRune(runes[j])
				}
				j++
			}
			i = j
		case c == '`':
			end := i + 1
			for end < len(runes) && runes[end] != '`' {
				end++
			}
			if err := checkShellSegment(string(runes[i+1:min(end, len(runes))]), functions, depth+1); err != nil {
				return err
			}
			inWord = true
			word.WriteString("x")
			i = end
		case c == '$' && i+1 < len(runes) && runes[i+1] == '(':
			if i+2 < len(runes) && runes[i+2] == '(' {
				// Arithmetic expansion: not a command.
				inWord = true
				word.WriteString("0")
				_, end := matchParen(runes, i+1)
				i = end
				continue
			}
			inner, end := matchParen(runes, i+1)
			if err := checkShellSegment(inner, functions, depth+1); err != nil {
				return err
			}
			inWord = true
			word.WriteString("x")
			i = end
		case (c == '<' || c == '>') && i+1 < len(runes) && runes[i+1] == '(':
			inner, end := matchParen(runes, i+1)
			if err := checkShellSegment(inner, functions, depth+1); err != nil {
				return err
			}
			i = end
		case c == '#' && !inWord:
			for i < len(runes) && runes[i] != '\n' {
				i++
			}
			i--
		case c == '\n':
			if err := separate(); err != nil {
				return err
			}
			for len(pending) > 0 {
				doc := pending[0]
				pending = pending[1:]
				for i+1 < len(runes) {
					j := i + 1
					for j < len(runes) && runes[j] != '\n' {
						j++
					}
					line := string(runes[i+1 : j])
					i = j
					if doc.strip {
						line = strings.TrimLeft(line, "\t")
					}
					if line == doc.delimiter {
						break
					}
				}
			}
		case c == ';' || c == '|' || c == '(' || c == ')':
			if err := separate(); err != nil {
				return err
			}
		case c == '&':
			prev := rune(0)
			if i > 0 {
				prev = runes[i-1]
			}
			if prev == '>' || prev == '<' || (i+1 < len(runes) && runes[i+1] == '>' && !inWord) {
				inWord = true
				word.WriteRune(c)
				continue
			}
			if err := separate(); err != nil {
				return err
			}
		case c == '{' && !inWord:
			if i+1 < len(runes) && (runes[i+1] == ' ' || runes[i+1] == '\t' || runes[i+1] == '\n') {
				if err := flush(); err != nil {
					return err
				}
				expect = true
			} else {
				inWord = true
				word.WriteRune(c)
			}
		case c == ' ' || c == '\t' || c == '\r':
			if err := flush(); err != nil {
				return err
			}
		default:
			inWord = true
			word.WriteRune(c)
		}
	}
	if err := flush(); err != nil {
		return err
	}
	return validateShellCurl(text)
}

var shellURL = regexp.MustCompile(`[A-Za-z][A-Za-z0-9+.-]*://([^/\s'"?#:]*)`)

// curl and python3 are useful for the local-server tasks, so they are allowed
// against loopback only. The sandbox has no network at all; this just makes the
// restriction explicit and teachable.
func validateShellCurl(text string) error {
	if !strings.Contains(text, "curl") {
		return nil
	}
	for _, m := range shellURL.FindAllStringSubmatch(text, -1) {
		host := strings.TrimPrefix(strings.ToLower(m[1]), "[")
		host = strings.TrimSuffix(host, "]")
		if host != "localhost" && host != "127.0.0.1" && host != "::1" && !strings.HasPrefix(host, "$") && host != "" {
			return fmt.Errorf("curl: only localhost addresses are reachable from the course sandbox")
		}
	}
	return nil
}

// matchParen returns the text between the parenthesis at open and its match,
// and the index of the closing parenthesis.
func matchParen(runes []rune, open int) (string, int) {
	depth := 0
	for j := open; j < len(runes); j++ {
		switch runes[j] {
		case '\\':
			j++
		case '\'':
			for j++; j < len(runes) && runes[j] != '\''; j++ {
			}
		case '"':
			for j++; j < len(runes) && runes[j] != '"'; j++ {
				if runes[j] == '\\' {
					j++
				}
			}
		case '(':
			depth++
		case ')':
			depth--
			if depth == 0 {
				return string(runes[open+1 : j]), j
			}
		}
	}
	return string(runes[min(open+1, len(runes)):]), len(runes)
}
