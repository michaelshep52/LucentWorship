// User-requested app replacement. User data is read only, and backed up cold.
package main

import (
	"archive/tar"
	"archive/zip"
	"compress/gzip"
	"crypto/sha256"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
	"time"
)

const maxUpdateBytes int64 = 2 * 1024 * 1024 * 1024
const maxExpandedUpdateBytes int64 = 8 * 1024 * 1024 * 1024

type updatePlan struct {
	Schema         int    `json:"schema"`
	ID             string `json:"id"`
	Installed      string `json:"installed"`
	Profile        string `json:"profile"`
	CurrentVersion string `json:"currentVersion"`
	Version        string `json:"version"`
	Platform       string `json:"platform"`
	Arch           string `json:"arch"`
	Archive        string `json:"archive"`
	ArchiveRoot    string `json:"archiveRoot"`
	SHA256         string `json:"sha256"`
	Bytes          int64  `json:"bytes"`
	ParentPID      int    `json:"parentPID"`
	job            string
	launchedPID    int
}

var updateID = regexp.MustCompile(`^[a-f0-9]{32}$`)
var updateVersion = regexp.MustCompile(`^[0-9]+[.][0-9]+[.][0-9]+(-[0-9A-Za-z.-]+)?$`)

func inside(root, name string) bool {
	rel, err := filepath.Rel(root, name)
	return err == nil && rel != "." && rel != ".." && !strings.HasPrefix(rel, ".."+string(filepath.Separator)) && !filepath.IsAbs(rel)
}

func readUpdatePlan(file string) (*updatePlan, error) {
	info, err := os.Lstat(file)
	if err != nil || !info.Mode().IsRegular() || info.Size() > 16384 {
		return nil, errors.New("The update plan is missing or invalid. Keep using the current version")
	}
	if runtime.GOOS != "windows" && info.Mode().Perm()&0077 != 0 {
		return nil, errors.New("The update plan is not private")
	}
	data, err := os.ReadFile(file)
	if err != nil {
		return nil, err
	}
	var p updatePlan
	decoder := json.NewDecoder(strings.NewReader(string(data)))
	decoder.DisallowUnknownFields()
	if decoder.Decode(&p) != nil || p.Schema != 1 || !updateID.MatchString(p.ID) || !updateVersion.MatchString(p.CurrentVersion) || !updateVersion.MatchString(p.Version) || p.Version == p.CurrentVersion {
		return nil, errors.New("The update plan has an unsupported version")
	}
	p.job = filepath.Dir(file)
	actual, err := filepath.EvalSymlinks(p.job)
	if err != nil || actual != p.job || filepath.Base(p.job) != "job-"+p.ID || p.Platform != runtime.GOOS || p.Arch != runtime.GOARCH || p.ParentPID < 1 {
		return nil, errors.New("This update does not match this computer")
	}
	jobInfo, err := os.Stat(p.job)
	if err != nil || runtime.GOOS != "windows" && jobInfo.Mode().Perm()&0077 != 0 {
		return nil, errors.New("The update staging folder is not private")
	}
	if _, err = hex.DecodeString(p.SHA256); err != nil || len(p.SHA256) != 64 || p.Bytes < 1 || p.Bytes >= maxUpdateBytes || p.Archive != filepath.Join(p.job, "download") {
		return nil, errors.New("The update download identity is invalid")
	}
	for _, name := range []string{p.Installed, p.Profile} {
		actual, err = filepath.EvalSymlinks(name)
		if err != nil || actual != name || !filepath.IsAbs(name) || filepath.Dir(name) == name {
			return nil, errors.New("The app or library location changed; no files were replaced")
		}
	}
	if inside(p.Installed, p.Profile) || inside(p.Profile, p.Installed) || p.Installed == p.Profile || inside(p.Profile, p.job) || inside(p.Installed, p.job) {
		return nil, errors.New("Keep the app, saved library and update staging in separate folders")
	}
	arch := map[string]string{"amd64": "x64", "arm64": "arm64"}[p.Arch]
	platform := map[string]string{"windows": "win32", "darwin": "darwin", "linux": "linux"}[p.Platform]
	expected := "Lucent Worship Local-" + platform + "-" + arch
	if p.Platform == "darwin" {
		expected = "Lucent Worship Local.app"
	}
	if p.ArchiveRoot != expected {
		return nil, errors.New("The archive is for a different app")
	}
	if err = validateUpdateApp(p.Installed, p.CurrentVersion); err != nil {
		return nil, err
	}
	return &p, nil
}

func updateExecutable(root string) string {
	if runtime.GOOS == "darwin" {
		return filepath.Join(root, "Contents", "MacOS", "Lucent Worship Local")
	}
	if runtime.GOOS == "windows" {
		return filepath.Join(root, "Lucent Worship Local.exe")
	}
	return filepath.Join(root, "Lucent Worship Local")
}

func updateSibling(p *updatePlan, kind string) string {
	name := ".Lucent-" + kind + "-" + p.ID
	if p.Platform == "darwin" {
		name += ".app"
	}
	return filepath.Join(filepath.Dir(p.Installed), name)
}

// Read only a small package.json from the ASAR; never execute imported code.
func validateUpdateApp(root, version string) error {
	resources := filepath.Join(root, "resources")
	if runtime.GOOS == "darwin" {
		resources = filepath.Join(root, "Contents", "Resources")
	}
	f, err := os.Open(filepath.Join(resources, "app.asar"))
	if err != nil {
		return errors.New("The app archive is missing; the current app was retained")
	}
	defer f.Close()
	var prefix [8]byte
	if _, err = io.ReadFull(f, prefix[:]); err != nil {
		return err
	}
	n := int64(binary.LittleEndian.Uint32(prefix[4:]))
	if n < 8 || n > 16*1024*1024 {
		return errors.New("Invalid app archive header")
	}
	header := make([]byte, n)
	if _, err = io.ReadFull(f, header); err != nil {
		return err
	}
	length := int64(binary.LittleEndian.Uint32(header[4:8]))
	if length < 1 || length > n-8 {
		return errors.New("Invalid app archive metadata")
	}
	var tree struct {
		Files map[string]struct {
			Size     int64  `json:"size"`
			Offset   string `json:"offset"`
			Link     string `json:"link"`
			Unpacked bool   `json:"unpacked"`
		} `json:"files"`
	}
	if json.Unmarshal(header[8:8+length], &tree) != nil {
		return errors.New("Invalid app archive metadata")
	}
	entry, ok := tree.Files["package.json"]
	var offset int64
	if !ok || entry.Link != "" || entry.Unpacked || entry.Size < 1 || entry.Size > 16384 || !regexp.MustCompile(`^[0-9]{1,12}$`).MatchString(entry.Offset) {
		return errors.New("Invalid app identity")
	}
	if _, err = fmt.Sscan(entry.Offset, &offset); err != nil {
		return err
	}
	info, err := f.Stat()
	if err != nil || offset < 0 || 8+n+offset+entry.Size > info.Size() {
		return errors.New("Invalid app identity bounds")
	}
	data := make([]byte, entry.Size)
	if _, err = f.ReadAt(data, 8+n+offset); err != nil {
		return err
	}
	var identity struct {
		Name    string `json:"name"`
		Version string `json:"version"`
		Main    string `json:"main"`
	}
	if json.Unmarshal(data, &identity) != nil || identity.Name != "lucent-worship-local" || identity.Version != version || identity.Main != "main.cjs" {
		return errors.New("The downloaded app does not match the offered Lucent version")
	}
	exe, err := os.Lstat(updateExecutable(root))
	if err != nil || !exe.Mode().IsRegular() {
		return errors.New("The app executable is missing")
	}
	return nil
}

func fileDigest(file string) (string, error) {
	f, err := os.Open(file)
	if err != nil {
		return "", err
	}
	defer f.Close()
	h := sha256.New()
	if _, err = io.Copy(h, f); err != nil {
		return "", err
	}
	return hex.EncodeToString(h.Sum(nil)), nil
}

func updateState(p *updatePlan, phase, message string) error {
	data, err := json.Marshal(map[string]any{"schema": 1, "id": p.ID, "version": p.Version, "phase": phase, "message": message, "appPID": p.launchedPID, "updatedAt": time.Now().UTC().Format(time.RFC3339)})
	if err != nil {
		return err
	}
	file := filepath.Join(p.job, "status.json")
	if err = os.WriteFile(file+".tmp", data, 0600); err != nil {
		return err
	}
	return os.Rename(file+".tmp", file)
}

type archiveOutput struct {
	root, prefix string
	seen         map[string]bool
	links        map[string]string
	total        int64
}

func (a *archiveOutput) entry(name string, mode fs.FileMode, size int64, target string, source io.Reader) error {
	if strings.HasPrefix(name, "__MACOSX/") {
		return nil
	}
	name = strings.TrimSuffix(name, "/")
	if name == "" || strings.ContainsAny(name, "\\:\x00") || strings.HasPrefix(name, "/") || len(name) > 2048 {
		return errors.New("An update contains an unsafe file path")
	}
	for _, part := range strings.Split(name, "/") {
		if part == "." || part == ".." || part == "" {
			return errors.New("An update contains an unsafe file path")
		}
	}
	if name != a.prefix && !strings.HasPrefix(name, a.prefix+"/") {
		return errors.New("The update contains unrelated files")
	}
	key := strings.ToLower(name)
	if a.seen[key] || len(a.seen) >= 50000 {
		return errors.New("The update has duplicate or too many files")
	}
	a.seen[key] = true
	file := filepath.Join(a.root, filepath.FromSlash(name))
	if !inside(a.root, file) {
		return errors.New("The update escapes its staging folder")
	}
	if mode.IsDir() {
		return os.MkdirAll(file, 0700)
	}
	if size < 0 || size >= maxUpdateBytes || size > maxExpandedUpdateBytes-a.total {
		return errors.New("The update expands beyond its safe size limit")
	}
	a.total += size
	if mode&os.ModeSymlink != 0 {
		if target == "" {
			data, err := io.ReadAll(io.LimitReader(source, 4097))
			if err != nil || len(data) > 4096 {
				return errors.New("Invalid update link")
			}
			target = string(data)
		}
		resolved := filepath.Clean(filepath.Join(filepath.Dir(file), filepath.FromSlash(target)))
		if filepath.IsAbs(target) || strings.ContainsAny(target, "\\:\x00") || !inside(filepath.Join(a.root, a.prefix), resolved) {
			return errors.New("An update link escapes the app")
		}
		a.links[file] = target
		return nil
	}
	if !mode.IsRegular() {
		return errors.New("The update contains unsupported file types")
	}
	if err := os.MkdirAll(filepath.Dir(file), 0700); err != nil {
		return err
	}
	f, err := os.OpenFile(file, os.O_CREATE|os.O_EXCL|os.O_WRONLY, mode.Perm()&0777)
	if err != nil {
		return err
	}
	written, copyErr := io.CopyN(f, source, size)
	syncErr := f.Sync()
	closeErr := f.Close()
	if copyErr != nil || written != size {
		return errors.New("The update file is incomplete")
	}
	if syncErr != nil {
		return syncErr
	}
	return closeErr
}

func extractUpdate(p *updatePlan, destination string) error {
	if err := os.Mkdir(destination, 0700); err != nil {
		return err
	}
	a := archiveOutput{root: destination, prefix: p.ArchiveRoot, seen: map[string]bool{}, links: map[string]string{}}
	if p.Platform == "linux" {
		f, err := os.Open(p.Archive)
		if err != nil {
			return err
		}
		defer f.Close()
		gz, err := gzip.NewReader(f)
		if err != nil {
			return err
		}
		defer gz.Close()
		r := tar.NewReader(gz)
		for {
			h, err := r.Next()
			if err == io.EOF {
				break
			}
			if err != nil {
				return err
			}
			mode := fs.FileMode(h.Mode) & 0777
			switch h.Typeflag {
			case tar.TypeDir:
				mode |= os.ModeDir
			case tar.TypeSymlink:
				mode |= os.ModeSymlink
			case tar.TypeReg, tar.TypeRegA:
			default:
				return errors.New("Unsupported update archive entry")
			}
			if err = a.entry(h.Name, mode, h.Size, h.Linkname, r); err != nil {
				return err
			}
		}
	} else {
		r, err := zip.OpenReader(p.Archive)
		if err != nil {
			return err
		}
		defer r.Close()
		for _, entry := range r.File {
			if entry.UncompressedSize64 > uint64(maxUpdateBytes) {
				return errors.New("Update file exceeds its safe size limit")
			}
			source, err := entry.Open()
			if err != nil {
				return err
			}
			name := entry.Name
			// .NET's Windows ZIP writer uses relative backslashes. Normalize
			// them before the same traversal, drive, UNC and duplicate checks.
			if p.Platform == "windows" {
				name = strings.ReplaceAll(name, "\\", "/")
			}
			err = a.entry(name, entry.Mode(), int64(entry.UncompressedSize64), "", source)
			closeErr := source.Close()
			if err != nil {
				return err
			}
			if closeErr != nil {
				return closeErr
			}
		}
	}
	// Links are created last, so archive files cannot traverse a link while writing.
	for file, target := range a.links {
		if err := os.MkdirAll(filepath.Dir(file), 0700); err != nil {
			return err
		}
		if err := os.Symlink(target, file); err != nil {
			return err
		}
	}
	for file := range a.links {
		actual, err := filepath.EvalSymlinks(file)
		if err != nil || !inside(filepath.Join(destination, p.ArchiveRoot), actual) {
			return errors.New("An app link is invalid")
		}
	}
	return validateUpdateApp(filepath.Join(destination, p.ArchiveRoot), p.Version)
}

type updateFile struct {
	Size   int64  `json:"size"`
	SHA256 string `json:"sha256,omitempty"`
	Link   string `json:"link,omitempty"`
	Mode   uint32 `json:"mode"`
}

func updateManifest(root string) (map[string]updateFile, error) {
	values := map[string]updateFile{}
	err := filepath.WalkDir(root, func(name string, entry fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if name == root {
			return nil
		}
		relative, err := filepath.Rel(root, name)
		if err != nil {
			return err
		}
		info, err := entry.Info()
		if err != nil {
			return err
		}
		if entry.IsDir() {
			return nil
		}
		if len(values) >= 100000 {
			return errors.New("Too many files for an automatic recovery backup; use a manual app upgrade")
		}
		item := updateFile{Size: info.Size(), Mode: uint32(info.Mode().Perm())}
		if info.Mode()&os.ModeSymlink != 0 {
			item.Link, err = os.Readlink(name)
		} else if info.Mode().IsRegular() {
			item.SHA256, err = fileDigest(name)
		} else {
			return errors.New("Unsupported file in app or saved library")
		}
		if err != nil {
			return err
		}
		values[relative] = item
		return nil
	})
	return values, err
}

func equalUpdateManifest(a, b map[string]updateFile) bool {
	if len(a) != len(b) {
		return false
	}
	for key, value := range a {
		if b[key] != value {
			return false
		}
	}
	return true
}

func copyUpdateTree(source, target string) error {
	canonical, err := filepath.EvalSymlinks(source)
	if err != nil {
		return err
	}
	source = canonical
	if _, err := os.Lstat(target); !os.IsNotExist(err) {
		return errors.New("The update backup/staging folder already exists")
	}
	if err := os.Mkdir(target, 0700); err != nil {
		return err
	}
	return filepath.WalkDir(source, func(name string, entry fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if name == source {
			return nil
		}
		relative, err := filepath.Rel(source, name)
		if err != nil {
			return err
		}
		destination := filepath.Join(target, relative)
		info, err := entry.Info()
		if err != nil {
			return err
		}
		if entry.IsDir() {
			return os.Mkdir(destination, 0700)
		}
		if info.Mode()&os.ModeSymlink != 0 {
			link, err := os.Readlink(name)
			if err != nil {
				return err
			}
			actual, err := filepath.EvalSymlinks(name)
			if err != nil || !inside(source, actual) {
				return errors.New("An app or library link points outside its folder")
			}
			return os.Symlink(link, destination)
		}
		if !info.Mode().IsRegular() {
			return errors.New("Unsupported app or library file")
		}
		in, err := os.Open(name)
		if err != nil {
			return err
		}
		defer in.Close()
		out, err := os.OpenFile(destination, os.O_WRONLY|os.O_CREATE|os.O_EXCL, info.Mode().Perm()&0777)
		if err != nil {
			return err
		}
		_, copyErr := io.Copy(out, in)
		syncErr := out.Sync()
		closeErr := out.Close()
		if copyErr != nil {
			return copyErr
		}
		if syncErr != nil {
			return syncErr
		}
		return closeErr
	})
}

func stageUpdate(p *updatePlan) error {
	_ = updateState(p, "verifying", "Verifying the download and preparing the replacement app…")
	info, err := os.Stat(p.Archive)
	if err != nil || info.Size() != p.Bytes {
		return errors.New("The update download is incomplete")
	}
	digest, err := fileDigest(p.Archive)
	if err != nil || digest != p.SHA256 {
		return errors.New("The update checksum did not match GitHub; no app or saved data was changed")
	}
	staged := filepath.Join(p.job, "staged")
	if err = extractUpdate(p, staged); err != nil {
		return err
	}
	next := updateSibling(p, "update")
	source := filepath.Join(staged, p.ArchiveRoot)
	if err = copyUpdateTree(source, next); err != nil {
		return errors.New("Lucent cannot write to its install folder. The current version and saved data were retained; use the download installation steps")
	}
	a, err := updateManifest(source)
	if err != nil {
		return err
	}
	b, err := updateManifest(next)
	if err != nil || !equalUpdateManifest(a, b) {
		return errors.New("The staged app copy did not verify")
	}
	data, err := json.Marshal(a)
	if err != nil {
		return err
	}
	if err = os.WriteFile(filepath.Join(p.job, "app-manifest.json"), data, 0600); err != nil {
		return err
	}
	return updateState(p, "ready", "The verified update is ready. Lucent will close, back up your library and restart.")
}

func applyUpdate(p *updatePlan) error {
	if p.ParentPID != os.Getppid() {
		return errors.New("The update must be started by the running Lucent app")
	}
	// A fresh heartbeat distinguishes this helper from an unrelated process that
	// later reuses its PID after a reboot or interrupted update.
	heartbeat := filepath.Join(p.job, "helper-alive")
	if err := os.WriteFile(heartbeat, []byte(p.ID), 0600); err != nil {
		return err
	}
	done := make(chan struct{})
	defer close(done)
	defer os.Remove(heartbeat)
	go func() {
		ticker := time.NewTicker(5 * time.Second)
		defer ticker.Stop()
		for {
			select {
			case <-done:
				return
			case <-ticker.C:
				_ = os.WriteFile(heartbeat, []byte(p.ID), 0600)
			}
		}
	}()
	_ = updateState(p, "waiting", "Waiting for Lucent to finish closing…")
	deadline := time.Now().Add(45 * time.Second)
	for updateProcessAlive(p.ParentPID) {
		if time.Now().After(deadline) {
			return errors.New("Lucent did not finish closing; the existing app and saved data were retained")
		}
		time.Sleep(150 * time.Millisecond)
	}
	return replaceUpdateFiles(p)
}

func replaceUpdateFiles(p *updatePlan) error {
	next := updateSibling(p, "update")
	previous := updateSibling(p, "previous")
	if _, err := os.Lstat(previous); !os.IsNotExist(err) {
		return errors.New("The previous app recovery folder already exists")
	}
	data, err := os.ReadFile(filepath.Join(p.job, "app-manifest.json"))
	if err != nil {
		return err
	}
	var expected map[string]updateFile
	if json.Unmarshal(data, &expected) != nil {
		return errors.New("The update manifest is invalid")
	}
	actual, err := updateManifest(next)
	if err != nil || !equalUpdateManifest(expected, actual) {
		return errors.New("The staged app changed; the old app was retained")
	}
	if err = validateUpdateApp(next, p.Version); err != nil {
		return err
	}
	_ = updateState(p, "backing-up", "Backing up your saved songs, services, media and settings…")
	before, err := updateManifest(p.Profile)
	if err != nil {
		return err
	}
	backup := filepath.Join(p.job, "saved-library-backup")
	if err = copyUpdateTree(p.Profile, backup); err != nil {
		return err
	}
	after, err := updateManifest(p.Profile)
	if err != nil || !equalUpdateManifest(before, after) {
		return errors.New("The library changed while being backed up. No app was replaced")
	}
	saved, err := updateManifest(backup)
	if err != nil || !equalUpdateManifest(before, saved) {
		return errors.New("The saved-library backup did not verify. No app was replaced")
	}
	_ = updateState(p, "installing", "Installing the verified app; your saved library stays in place…")
	if err = os.Rename(p.Installed, previous); err != nil {
		return errors.New("The install folder is in use. The current app and library were retained")
	}
	if err = os.Rename(next, p.Installed); err != nil {
		_ = os.Rename(previous, p.Installed)
		return err
	}
	_ = updateState(p, "restarting", "Reopening Lucent and checking the saved library…")
	child := exec.Command(updateExecutable(p.Installed), "--lucent-update-job="+p.ID)
	if err = child.Start(); err != nil {
		_ = os.Rename(p.Installed, next)
		_ = os.Rename(previous, p.Installed)
		return errors.New("The updated app could not start; the previous app was restored")
	}
	p.launchedPID = child.Process.Pid
	_ = updateState(p, "restarting", "Reopening Lucent and checking the saved library…")
	deadline := time.Now().Add(60 * time.Second)
	for time.Now().Before(deadline) {
		if data, err = os.ReadFile(filepath.Join(p.job, "library-ready")); err == nil && string(data) == p.ID {
			return updateState(p, "complete", "Lucent was upgraded. Your library and settings were preserved; the previous app and recovery backup are retained.")
		}
		if !updateProcessAlive(child.Process.Pid) {
			break
		}
		time.Sleep(200 * time.Millisecond)
	}
	_ = child.Process.Kill()
	_ = child.Wait()
	if err = os.Rename(p.Installed, next); err != nil {
		return errors.New("The new app did not confirm startup. Your library backup and previous app are retained for recovery")
	}
	if err = os.Rename(previous, p.Installed); err != nil {
		return errors.New("Automatic rollback could not finish. Your previous app and saved-library backup are retained")
	}
	return errors.New("The update did not complete its library check. The previous app was restored; your saved library was not replaced")
}

func runUpdate(mode, file string) error {
	p, err := readUpdatePlan(file)
	if err != nil {
		return err
	}
	if mode == "update-stage" {
		err = stageUpdate(p)
	} else if mode == "update-apply" {
		err = applyUpdate(p)
	} else {
		err = errors.New("Unknown update operation")
	}
	if err != nil {
		_ = updateState(p, "failed", err.Error())
		// A failed update reopens the verified previous version, after releasing
		// the startup guard. Never roll a profile back over the user's newer data.
		if mode == "update-apply" && !updateProcessAlive(p.ParentPID) && validateUpdateApp(p.Installed, p.CurrentVersion) == nil {
			previous := exec.Command(updateExecutable(p.Installed))
			if previous.Start() == nil {
				p.launchedPID = previous.Process.Pid
				_ = updateState(p, "failed", err.Error())
			}
		}
	}
	if err == nil && mode == "update-apply" {
		_ = os.Remove(p.Archive)
		_ = os.RemoveAll(filepath.Join(p.job, "staged"))
	}
	return err
}
