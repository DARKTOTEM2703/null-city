package main

import (
	"embed"
	"mime"
	"net/http"
	"path"
	"regexp"
	"strings"
)

// Archivos del frontend, solo cuando van dentro del binario (en producción los sirve Vercel).

//go:embed all:static
var webFiles embed.FS

var fingerprintedAssetName = regexp.MustCompile(`-[A-Za-z0-9_-]{8,}\.[A-Za-z0-9]+$`)

func staticCacheControl(name string) string {
	if name == "index.html" {
		return "no-cache, max-age=0, must-revalidate"
	}
	base := path.Base(name)
	if strings.HasPrefix(name, "assets/") && fingerprintedAssetName.MatchString(base) {
		return "public, max-age=31536000, immutable"
	}
	return "no-cache, max-age=0, must-revalidate"
}

func (h *hub) web(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		w.WriteHeader(http.StatusMethodNotAllowed)
		return
	}
	if r.URL.Path == "/api" || strings.HasPrefix(r.URL.Path, "/api/") {
		http.NotFound(w, r)
		return
	}
	name := strings.TrimPrefix(path.Clean("/"+r.URL.Path), "/")
	if name == "." || name == "" {
		name = "index.html"
	}
	contents, err := webFiles.ReadFile("static/" + name)
	if err != nil {
		if path.Ext(name) != "" {
			http.NotFound(w, r)
			return
		}
		contents, err = webFiles.ReadFile("static/index.html")
		if err != nil {
			http.Error(w, "frontend assets are not embedded", http.StatusServiceUnavailable)
			return
		}
		name = "index.html"
	}
	if contentType := mime.TypeByExtension(path.Ext(name)); contentType != "" {
		w.Header().Set("Content-Type", contentType)
	}
	w.Header().Set("Cache-Control", staticCacheControl(name))
	setSecurityHeaders(w)
	if r.Method == http.MethodGet {
		_, _ = w.Write(contents)
	}
}
