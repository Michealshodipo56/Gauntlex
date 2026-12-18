import Editor, { loader } from "@monaco-editor/react";
import * as monaco from "monaco-editor";
import BaseWorker from "monaco-editor/editor/editor.worker.js?worker";
import TypeScriptWorker from "monaco-editor/language/typescript/ts.worker.js?worker";
import HtmlWorker from "monaco-editor/language/html/html.worker.js?worker";
import CssWorker from "monaco-editor/language/css/css.worker.js?worker";
import JsonWorker from "monaco-editor/language/json/json.worker.js?worker";

// Bundle Monaco and language workers with the IDE instead of reaching a CDN.
(globalThis as typeof globalThis & { MonacoEnvironment?: monaco.Environment }).MonacoEnvironment = {
  getWorker(_moduleId, label) {
    const Worker = label === "typescript" || label === "javascript" ? TypeScriptWorker
      : label === "html" || label === "handlebars" || label === "razor" ? HtmlWorker
      : label === "css" || label === "scss" || label === "less" ? CssWorker
      : label === "json" ? JsonWorker : BaseWorker;
    return new Worker();
  },
};
loader.config({ monaco });

export default Editor;
