package main

import (
	"archive/zip"
	"bytes"
	"encoding/binary"
	"encoding/json"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

func syntheticUpdateApp(t *testing.T, root, version string) {
	t.Helper()
	resource := filepath.Join(root, "resources")
	if runtime.GOOS == "darwin" {
		resource = filepath.Join(root, "Contents", "Resources")
	}
	if err := os.MkdirAll(resource, 0700); err != nil {
		t.Fatal(err)
	}
	identity, _ := json.Marshal(map[string]string{"name": "lucent-worship-local", "version": version, "main": "main.cjs"})
	headerJSON, _ := json.Marshal(map[string]any{"files": map[string]any{"package.json": map[string]any{"size": len(identity), "offset": "0"}}})
	header := make([]byte, 8+len(headerJSON))
	binary.LittleEndian.PutUint32(header, uint32(4+len(headerJSON)))
	binary.LittleEndian.PutUint32(header[4:], uint32(len(headerJSON)))
	copy(header[8:], headerJSON)
	prefix := make([]byte, 8)
	binary.LittleEndian.PutUint32(prefix, 4)
	binary.LittleEndian.PutUint32(prefix[4:], uint32(len(header)))
	if err := os.WriteFile(filepath.Join(resource, "app.asar"), append(append(prefix, header...), identity...), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(filepath.Dir(updateExecutable(root)), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(updateExecutable(root), []byte("synthetic executable"), 0700); err != nil {
		t.Fatal(err)
	}
}
func TestUpdateASARIdentityBounds(t *testing.T) {
	root := filepath.Join(t.TempDir(), "app")
	syntheticUpdateApp(t, root, "0.2.0")
	if err := validateUpdateApp(root, "0.2.0"); err != nil {
		t.Fatal(err)
	}
	if validateUpdateApp(root, "0.3.0") == nil {
		t.Fatal("accepted different version")
	}
	resource := filepath.Join(root, "resources", "app.asar")
	if runtime.GOOS == "darwin" {
		resource = filepath.Join(root, "Contents", "Resources", "app.asar")
	}
	data, _ := os.ReadFile(resource)
	binary.LittleEndian.PutUint32(data[4:], 0xffffffff)
	_ = os.WriteFile(resource, data, 0600)
	if validateUpdateApp(root, "0.2.0") == nil {
		t.Fatal("accepted oversized header")
	}
}
func TestUpdateExtractionRejectsTraversalLinksDuplicatesAndLimits(t *testing.T) {
	cases := []struct {
		name   string
		mode   os.FileMode
		size   int64
		target string
	}{{"app/../../outside", 0600, 1, ""}, {"/tmp/outside", 0600, 1, ""}, {"other/file", 0600, 1, ""}, {"app/a\\b", 0600, 1, ""}, {"app/file", 0600, maxUpdateBytes, ""}, {"app/link", os.ModeSymlink, 1, "../../outside"}, {"app/link", os.ModeSymlink, 1, "/etc/passwd"}, {"app/device", os.ModeDevice, 1, ""}}
	for _, c := range cases {
		t.Run(strings.ReplaceAll(c.name, "/", "_"), func(t *testing.T) {
			a := archiveOutput{root: t.TempDir(), prefix: "app", seen: map[string]bool{}, links: map[string]string{}}
			if a.entry(c.name, c.mode, c.size, c.target, strings.NewReader("x")) == nil {
				t.Fatal("accepted unsafe archive")
			}
		})
	}
	a := archiveOutput{root: t.TempDir(), prefix: "app", seen: map[string]bool{}, links: map[string]string{}}
	if err := a.entry("app/File", 0600, 1, "", strings.NewReader("x")); err != nil {
		t.Fatal(err)
	}
	if a.entry("app/file", 0600, 1, "", strings.NewReader("x")) == nil {
		t.Fatal("accepted case collision")
	}
}
func TestUpdateColdBackupAndTamperDetection(t *testing.T) {
	root := t.TempDir()
	source := filepath.Join(root, "profile")
	_ = os.Mkdir(source, 0700)
	for _, name := range []string{"songs", "services", "media", "settings"} {
		_ = os.WriteFile(filepath.Join(source, name), []byte("private synthetic "+name), 0600)
	}
	before, err := updateManifest(source)
	if err != nil {
		t.Fatal(err)
	}
	backup := filepath.Join(root, "backup")
	if err = copyUpdateTree(source, backup); err != nil {
		t.Fatal(err)
	}
	copied, _ := updateManifest(backup)
	if !equalUpdateManifest(before, copied) {
		t.Fatal("backup changed bytes")
	}
	if copyUpdateTree(source, backup) == nil {
		t.Fatal("overwrote recovery copy")
	}
	_ = os.WriteFile(filepath.Join(source, "songs"), []byte("new operator edit"), 0600)
	changed, _ := updateManifest(source)
	if equalUpdateManifest(before, changed) {
		t.Fatal("missed concurrent edit")
	}
	saved, _ := updateManifest(backup)
	if !equalUpdateManifest(before, saved) {
		t.Fatal("backup changed")
	}
}
func TestUpdateBackupRejectsLinksOutsideProfile(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("Windows runner does not grant test symlink privilege")
	}
	root := t.TempDir()
	profile := filepath.Join(root, "profile")
	_ = os.Mkdir(profile, 0700)
	_ = os.WriteFile(filepath.Join(root, "secret"), []byte("unrelated"), 0600)
	_ = os.Symlink("../secret", filepath.Join(profile, "external"))
	if copyUpdateTree(profile, filepath.Join(root, "backup")) == nil {
		t.Fatal("followed external private data link")
	}
}
func TestUpdateWrongHashDoesNotReplaceAppOrData(t *testing.T) {
	root := t.TempDir()
	p := &updatePlan{ID: strings.Repeat("a", 32), job: root, Installed: filepath.Join(root, "app"), Profile: filepath.Join(root, "profile"), Archive: filepath.Join(root, "download"), SHA256: strings.Repeat("0", 64), Bytes: 3}
	_ = os.Mkdir(p.Profile, 0700)
	_ = os.WriteFile(filepath.Join(p.Profile, "songs"), []byte("saved"), 0600)
	_ = os.WriteFile(p.Archive, []byte("bad"), 0600)
	if stageUpdate(p) == nil {
		t.Fatal("accepted bad hash")
	}
	data, _ := os.ReadFile(filepath.Join(p.Profile, "songs"))
	if string(data) != "saved" {
		t.Fatal("changed saved library")
	}
}

func TestUpdateRejectsPrivateProfileOverlap(t *testing.T) {
	root, err := filepath.EvalSymlinks(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	id := strings.Repeat("d", 32)
	installed := filepath.Join(root, "app")
	syntheticUpdateApp(t, installed, "0.1.0")
	job := filepath.Join(root, "job-"+id)
	_ = os.Mkdir(job, 0700)
	p := updatePlan{Schema: 1, ID: id, Installed: installed, Profile: installed, CurrentVersion: "0.1.0", Version: "0.2.0", Platform: runtime.GOOS, Arch: runtime.GOARCH, Archive: filepath.Join(job, "download"), SHA256: strings.Repeat("a", 64), Bytes: 3, ParentPID: os.Getpid()}
	data, _ := json.Marshal(p)
	plan := filepath.Join(job, "plan.json")
	_ = os.WriteFile(plan, data, 0600)
	if _, err = readUpdatePlan(plan); err == nil {
		t.Fatal("accepted a library inside the app")
	}
}

func TestUpdatePreservesEmptyAndInternalLinkFiles(t *testing.T) {
	root := t.TempDir()
	source := filepath.Join(root, "source")
	_ = os.MkdirAll(filepath.Join(source, "real"), 0700)
	_ = os.WriteFile(filepath.Join(source, "real", "empty"), nil, 0600)
	if runtime.GOOS != "windows" {
		if err := os.Symlink("real", filepath.Join(source, "current")); err != nil {
			t.Fatal(err)
		}
	}
	target := filepath.Join(root, "copy")
	if err := copyUpdateTree(source, target); err != nil {
		t.Fatal(err)
	}
	a, _ := updateManifest(source)
	b, _ := updateManifest(target)
	if !equalUpdateManifest(a, b) {
		t.Fatal("internal link/empty file changed")
	}
}

func TestUpdateFailedLaunchRestoresPreviousAppWithoutOverwritingLibrary(t *testing.T) {
	root, err := filepath.EvalSymlinks(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	p := &updatePlan{ID: strings.Repeat("e", 32), job: filepath.Join(root, "job"), Installed: filepath.Join(root, "app"), Profile: filepath.Join(root, "profile"), CurrentVersion: "0.1.0", Version: "0.2.0"}
	_ = os.Mkdir(p.job, 0700)
	_ = os.Mkdir(p.Profile, 0700)
	_ = os.WriteFile(filepath.Join(p.Profile, "songs-services-settings-media"), []byte("saved original bytes"), 0600)
	syntheticUpdateApp(t, p.Installed, p.CurrentVersion)
	next := updateSibling(p, "update")
	syntheticUpdateApp(t, next, p.Version)
	expected, _ := updateManifest(next)
	data, _ := json.Marshal(expected)
	_ = os.WriteFile(filepath.Join(p.job, "app-manifest.json"), data, 0600)
	if replaceUpdateFiles(p) == nil {
		t.Fatal("invalid fixture executable unexpectedly launched")
	}
	if err = validateUpdateApp(p.Installed, p.CurrentVersion); err != nil {
		t.Fatal("previous app was not restored:", err)
	}
	saved, _ := os.ReadFile(filepath.Join(p.Profile, "songs-services-settings-media"))
	backup, _ := os.ReadFile(filepath.Join(p.job, "saved-library-backup", "songs-services-settings-media"))
	if string(saved) != "saved original bytes" || string(backup) != string(saved) {
		t.Fatal("library or recovery backup changed")
	}
}
func TestUpdateStagedTamperingCannotReplaceApp(t *testing.T) {
	root := t.TempDir()
	p := &updatePlan{ID: strings.Repeat("f", 32), job: filepath.Join(root, "job"), Installed: filepath.Join(root, "app"), Profile: filepath.Join(root, "profile"), CurrentVersion: "0.1.0", Version: "0.2.0"}
	_ = os.Mkdir(p.job, 0700)
	syntheticUpdateApp(t, p.Installed, p.CurrentVersion)
	next := updateSibling(p, "update")
	syntheticUpdateApp(t, next, p.Version)
	expected, _ := updateManifest(next)
	data, _ := json.Marshal(expected)
	_ = os.WriteFile(filepath.Join(p.job, "app-manifest.json"), data, 0600)
	_ = os.WriteFile(updateExecutable(next), []byte("changed"), 0700)
	if replaceUpdateFiles(p) == nil {
		t.Fatal("accepted changed staging")
	}
	if err := validateUpdateApp(p.Installed, p.CurrentVersion); err != nil {
		t.Fatal("changed current app")
	}
}

func TestWindowsZIPSeparatorsAreNormalizedWithoutPermittingEscapes(t *testing.T) {
	for _, kind := range []string{"valid", "traversal", "drive", "unc", "duplicate"} {
		t.Run(kind, func(t *testing.T) {
			root := t.TempDir()
			source := filepath.Join(root, "source")
			syntheticUpdateApp(t, source, "0.2.0")
			var buffer bytes.Buffer
			writer := zip.NewWriter(&buffer)
			err := filepath.WalkDir(source, func(name string, entry os.DirEntry, err error) error {
				if err != nil {
					return err
				}
				if entry.IsDir() {
					return nil
				}
				relative, _ := filepath.Rel(source, name)
				header := &zip.FileHeader{Name: "App\\" + strings.ReplaceAll(filepath.ToSlash(relative), "/", "\\"), Method: zip.Deflate}
				header.SetMode(0700)
				out, err := writer.CreateHeader(header)
				if err != nil {
					return err
				}
				data, err := os.ReadFile(name)
				if err != nil {
					return err
				}
				_, err = out.Write(data)
				return err
			})
			if err != nil {
				t.Fatal(err)
			}
			bad := ""
			switch kind {
			case "traversal":
				bad = "App\\..\\escaped"
			case "drive":
				bad = "C:\\outside"
			case "unc":
				bad = "\\\\server\\share"
			case "duplicate":
				relative, _ := filepath.Rel(source, updateExecutable(source))
				bad = "App/" + filepath.ToSlash(relative)
			}
			if bad != "" {
				out, err := writer.Create(bad)
				if err != nil {
					t.Fatal(err)
				}
				_, _ = out.Write([]byte("x"))
			}
			if err = writer.Close(); err != nil {
				t.Fatal(err)
			}
			archive := filepath.Join(root, "download")
			_ = os.WriteFile(archive, buffer.Bytes(), 0600)
			p := &updatePlan{Archive: archive, ArchiveRoot: "App", Platform: "windows", Version: "0.2.0"}
			err = extractUpdate(p, filepath.Join(root, "staged"))
			if kind == "valid" && err != nil {
				t.Fatal(err)
			}
			if kind != "valid" && err == nil {
				t.Fatal("accepted an unsafe Windows ZIP path")
			}
			if _, err = os.Stat(filepath.Join(root, "escaped")); !os.IsNotExist(err) {
				t.Fatal("archive escaped staging")
			}
		})
	}
}
