// Lucent's native Cast channel: manufacturer authentication before application messages.
package main

import (
	"bufio"
	"crypto/rand"
	"crypto/tls"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net"
	"net/url"
	"os"
	"regexp"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

type configuration struct {
	Host        string `json:"host"`
	Fingerprint string `json:"fingerprint"`
}
type command struct {
	Type        string          `json:"type"`
	Namespace   string          `json:"namespace"`
	Destination string          `json:"destination"`
	Payload     json.RawMessage `json:"payload"`
}

var outputMutex sync.Mutex

func emit(value any) {
	outputMutex.Lock()
	defer outputMutex.Unlock()
	_ = json.NewEncoder(os.Stdout).Encode(value)
}
func privateIPv4(value string) bool {
	ip := net.ParseIP(value)
	return ip != nil && ip.To4() != nil && ip.IsPrivate() && !ip.IsLoopback()
}
func allowedMediaURL(value string) bool {
	u, e := url.Parse(value)
	if e != nil || u.Scheme != "http" || u.User != nil || u.RawQuery != "" || u.Fragment != "" || !privateIPv4(u.Hostname()) || u.Port() != "47835" {
		return false
	}
	return regexp.MustCompile(`^/cast/[a-f0-9]{64}/live[.]m3u8$`).MatchString(u.Path)
}
func run(configurationFile string) error {
	info, err := os.Stat(configurationFile)
	if err != nil || !info.Mode().IsRegular() || info.Size() > 4096 {
		return errors.New("invalid native Cast configuration")
	}
	raw, err := os.ReadFile(configurationFile)
	if err != nil {
		return err
	}
	var config configuration
	if json.Unmarshal(raw, &config) != nil || !privateIPv4(config.Host) {
		return errors.New("select a Cast receiver on your private network")
	}
	if config.Fingerprint != "" {
		if len(config.Fingerprint) != 64 {
			return errors.New("invalid saved receiver identity")
		}
		if _, err = hex.DecodeString(config.Fingerprint); err != nil {
			return errors.New("invalid saved receiver identity")
		}
	}
	// Cast's short-lived self-signed TLS cert is bound to a manufacturer-signed
	// device certificate and a fresh nonce below. Never send app commands first.
	conn, err := tls.DialWithDialer(&net.Dialer{Timeout: 8 * time.Second}, "tcp", net.JoinHostPort(config.Host, "8009"), &tls.Config{MinVersion: tls.VersionTLS12, InsecureSkipVerify: true})
	if err != nil {
		return errors.New("Cast receiver did not answer; check its power, Wi-Fi and firewall")
	}
	defer conn.Close()
	_ = conn.SetDeadline(time.Now().Add(8 * time.Second))
	random := make([]byte, 12)
	if _, err = rand.Read(random); err != nil {
		return err
	}
	source := "sender-lucent-" + hex.EncodeToString(random)
	fingerprint, err := authenticate(conn, "sender-0", config.Fingerprint)
	if err != nil {
		return err
	}
	_ = conn.SetDeadline(time.Time{})
	emit(map[string]any{"type": "authenticated", "fingerprint": fingerprint})
	var writeMutex sync.Mutex
	send := func(namespace, destination string, payload json.RawMessage) error {
		frame, err := encodeEnvelope(castEnvelope{Source: source, Destination: destination, Namespace: namespace, Payload: payload})
		if err != nil {
			return err
		}
		writeMutex.Lock()
		defer writeMutex.Unlock()
		_ = conn.SetWriteDeadline(time.Now().Add(5 * time.Second))
		_, err = conn.Write(frame)
		return err
	}
	if err = send(nsConnection, "receiver-0", json.RawMessage(`{"type":"CONNECT"}`)); err != nil {
		return err
	}
	failed := make(chan error, 2)
	var lastPong atomic.Int64
	lastPong.Store(time.Now().UnixNano())
	var parentPing atomic.Int64
	parentPing.Store(time.Now().UnixNano())
	go func() {
		for {
			_ = conn.SetReadDeadline(time.Now().Add(20 * time.Second))
			message, e := readEnvelope(conn)
			if e != nil {
				failed <- errors.New("Cast receiver disconnected")
				return
			}
			if message.Destination != source && message.Destination != "*" {
				continue
			}
			if message.Namespace == nsHeartbeat {
				var value struct {
					Type string `json:"type"`
				}
				if json.Unmarshal(message.Payload, &value) != nil {
					continue
				}
				if value.Type == "PONG" {
					lastPong.Store(time.Now().UnixNano())
				}
				if value.Type == "PING" {
					_ = send(nsHeartbeat, message.Source, json.RawMessage(`{"type":"PONG"}`))
				}
				continue
			}
			if message.Namespace == nsReceiver || message.Namespace == nsMedia || message.Namespace == nsConnection {
				emit(map[string]any{"type": "message", "namespace": message.Namespace, "source": message.Source, "payload": message.Payload})
			}
		}
	}()
	go func() {
		scanner := bufio.NewScanner(os.Stdin)
		scanner.Buffer(make([]byte, 4096), maxMessage)
		for scanner.Scan() {
			var value command
			if json.Unmarshal(scanner.Bytes(), &value) != nil {
				failed <- errors.New("invalid native Cast command")
				return
			}
			if value.Type == "ping" {
				parentPing.Store(time.Now().UnixNano())
				continue
			}
			if value.Type != "send" || len(value.Destination) < 1 || len(value.Destination) > 256 || !json.Valid(value.Payload) || (value.Namespace != nsConnection && value.Namespace != nsReceiver && value.Namespace != nsMedia) {
				failed <- errors.New("invalid Cast application command")
				return
			}
			var body map[string]any
			if json.Unmarshal(value.Payload, &body) != nil {
				failed <- errors.New("invalid Cast command payload")
				return
			}
			if value.Namespace == nsMedia && body["type"] == "LOAD" {
				media, ok := body["media"].(map[string]any)
				content, okURL := media["contentId"].(string)
				if !ok || !okURL || !allowedMediaURL(content) {
					failed <- errors.New("Cast video URL must be a scoped local Lucent feed")
					return
				}
			}
			if e := send(value.Namespace, value.Destination, value.Payload); e != nil {
				failed <- e
				return
			}
		}
		failed <- errors.New("Lucent parent disconnected")
	}()
	ticker := time.NewTicker(time.Second)
	defer ticker.Stop()
	ticks := 0
	for {
		select {
		case err := <-failed:
			return err
		case <-ticker.C:
			if time.Since(time.Unix(0, parentPing.Load())) > 5*time.Second {
				return errors.New("Lucent parent heartbeat stopped")
			}
			if time.Since(time.Unix(0, lastPong.Load())) > 15*time.Second {
				return errors.New("Cast receiver heartbeat stopped")
			}
			ticks++
			if ticks%3 == 0 {
				if err = send(nsHeartbeat, "receiver-0", json.RawMessage(`{"type":"PING"}`)); err != nil {
					return err
				}
			}
		}
	}
}
func main() {
	if len(os.Args) == 3 && (os.Args[1] == "update-stage" || os.Args[1] == "update-apply") {
		if err := runUpdate(os.Args[1], os.Args[2]); err != nil {
			emit(map[string]any{"type": "error", "message": err.Error()})
			os.Exit(1)
		}
		return
	}
	if len(os.Args) != 3 || os.Args[1] != "connect" {
		fmt.Fprintln(os.Stderr, "Use Lucent to select Cast receivers.")
		os.Exit(2)
	}
	if err := run(os.Args[2]); err != nil {
		message := strings.ReplaceAll(err.Error(), "\n", " ")
		if len(message) > 300 {
			message = message[:300]
		}
		emit(map[string]any{"type": "error", "message": message})
		os.Exit(1)
	}
}
