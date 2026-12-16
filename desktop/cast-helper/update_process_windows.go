//go:build windows

package main

import "syscall"

func updateProcessAlive(pid int) bool {
	handle, err := syscall.OpenProcess(0x00100000, false, uint32(pid))
	if err != nil {
		return err == syscall.ERROR_ACCESS_DENIED
	}
	defer syscall.CloseHandle(handle)
	status, err := syscall.WaitForSingleObject(handle, 0)
	return err != nil || status == syscall.WAIT_TIMEOUT
}
