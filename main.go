package main

import (
	"encoding/json"
	"log"
	"net/http"
	"os"
	"sort"
	"strings"
	"sync"
)

type Aircraft struct {
	Registration string `json:"registration"`
	Model        string `json:"model"`
	Airline      string `json:"airline"`
	Status       string `json:"status"` // active | maintenance | grounded
}

var (
	mu    sync.RWMutex // handlers run concurrently
	fleet = map[string]Aircraft{
		"VT-ABC": {"VT-ABC", "A320neo", "Demo Air", "active"},
		"VT-XYZ": {"VT-XYZ", "B737-8", "Demo Air", "maintenance"},
	}
)

func reply(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	json.NewEncoder(w).Encode(v)
}

func fail(w http.ResponseWriter, code int, msg string) {
	reply(w, code, map[string]string{"error": msg})
}

func valid(s string) bool {
	return s == "active" || s == "maintenance" || s == "grounded"
}

func routes() http.Handler {
	m := http.NewServeMux()
	m.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		reply(w, 200, map[string]string{"status": "ok"})
	})
	m.HandleFunc("GET /aircraft", func(w http.ResponseWriter, r *http.Request) {
		mu.RLock()
		defer mu.RUnlock()
		list := []Aircraft{}
		for _, a := range fleet {
			list = append(list, a)
		}
		sort.Slice(list, func(i, j int) bool { return list[i].Registration < list[j].Registration })
		reply(w, 200, list)
	})
	m.HandleFunc("GET /aircraft/{reg}", func(w http.ResponseWriter, r *http.Request) {
		mu.RLock()
		defer mu.RUnlock()
		a, ok := fleet[strings.ToUpper(r.PathValue("reg"))]
		if !ok {
			fail(w, 404, "aircraft not found")
			return
		}
		reply(w, 200, a)
	})
	m.HandleFunc("POST /aircraft", func(w http.ResponseWriter, r *http.Request) {
		var a Aircraft
		if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<20)).Decode(&a); err != nil {
			fail(w, 400, "invalid JSON")
			return
		}
		a.Registration = strings.ToUpper(a.Registration)
		if a.Registration == "" || a.Model == "" || !valid(a.Status) {
			fail(w, 400, "registration, model and status (active|maintenance|grounded) are required")
			return
		}
		mu.Lock()
		defer mu.Unlock()
		if _, ok := fleet[a.Registration]; ok {
			fail(w, 409, "aircraft already exists")
			return
		}
		fleet[a.Registration] = a
		reply(w, 201, a)
	})
	return m
}

func withCORS(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func main() {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	log.Printf("aircraft-service listening on :%s", port)
	log.Fatal(http.ListenAndServe(":"+port, withCORS(routes())))
}
