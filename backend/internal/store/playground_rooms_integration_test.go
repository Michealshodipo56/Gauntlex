package store

import (
	"crypto/rand"
	"fmt"
	"sync"
	"testing"
)

func TestPlaygroundRoomsDurableCompareAndSwap(t *testing.T) {
	st, ctx := integrationStore(t)
	digest := make([]byte, 32)
	if _, err := rand.Read(digest); err != nil {
		t.Fatal(err)
	}
	created, err := st.CreatePlaygroundRoom(ctx, "room-owner", digest, map[string]string{"src/a.py": "print('hi')"}, []string{"src"})
	if err != nil || created == nil || created.Revision != 1 {
		t.Fatalf("create room=%+v err=%v", created, err)
	}
	found, err := st.PlaygroundRoom(ctx, digest, created.Revision)
	if err != nil || found == nil || found.Revision != 1 || found.Files != nil {
		t.Fatalf("conditional read room=%+v err=%v", found, err)
	}
	type update struct {
		room     *PlaygroundRoom
		conflict bool
		err      error
	}
	ch := make(chan update, 2)
	var wg sync.WaitGroup
	for i := 0; i < 2; i++ {
		wg.Add(1)
		go func(i int) {
			defer wg.Done()
			room, conflict, err := st.UpdatePlaygroundRoom(ctx, digest, 1, map[string]string{"src/a.py": fmt.Sprintf("version %d", i)}, []string{"src"})
			ch <- update{room, conflict, err}
		}(i)
	}
	wg.Wait()
	close(ch)
	conflicts := 0
	for result := range ch {
		if result.err != nil || result.room == nil || result.room.Revision != 2 {
			t.Fatalf("CAS result=%+v", result)
		}
		if result.conflict {
			conflicts++
		}
	}
	if conflicts != 1 {
		t.Fatalf("CAS conflicts=%d want 1", conflicts)
	}
	other, err := st.PlaygroundRoom(ctx, make([]byte, 32), 0)
	if err != nil || other != nil {
		t.Fatalf("unrelated digest read room=%+v err=%v", other, err)
	}
	if _, err = st.pool.Exec(ctx, `UPDATE playground_rooms SET expires_at=now()-interval '1 second' WHERE token_digest=$1`, digest); err != nil {
		t.Fatal(err)
	}
	old, conflict, err := st.UpdatePlaygroundRoom(ctx, digest, 2, map[string]string{}, []string{})
	if err != nil || conflict || old != nil {
		t.Fatalf("expired update room=%+v conflict=%t err=%v", old, conflict, err)
	}
}
