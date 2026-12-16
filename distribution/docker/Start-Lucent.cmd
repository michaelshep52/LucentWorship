@echo off
setlocal
cd /d "%~dp0"
where docker >nul 2>nul
if errorlevel 1 goto missing
set "LUCENT_DOCKER_ENDPOINT=%DOCKER_HOST%"
if not defined LUCENT_DOCKER_ENDPOINT for /f "delims=" %%I in ('docker context inspect --format "{{.Endpoints.docker.Host}}"') do set "LUCENT_DOCKER_ENDPOINT=%%I"
setlocal EnableDelayedExpansion
echo(!LUCENT_DOCKER_ENDPOINT!| findstr /B /C:"npipe://" /C:"unix://" /C:"tcp://127.0.0.1:" /C:"tcp://localhost:" >nul
if errorlevel 1 (endlocal & goto remote)
endlocal
docker info >nul 2>nul
if errorlevel 1 goto missing
set "LUCENT_CPU=amd64"
if /I "%PROCESSOR_ARCHITECTURE%"=="ARM64" set "LUCENT_CPU=arm64"
if /I "%PROCESSOR_ARCHITEW6432%"=="ARM64" set "LUCENT_CPU=arm64"
if exist "lucent-worship-linux-%LUCENT_CPU%.tar" docker load -i "lucent-worship-linux-%LUCENT_CPU%.tar"
if errorlevel 1 goto failed
docker tag lucent-worship:linux-%LUCENT_CPU% lucent-worship:local
if errorlevel 1 goto failed
docker compose -p lucent -f compose.yaml up -d --no-build --pull never
if errorlevel 1 goto failed
set "LUCENT_TRIES=0"
:waitready
docker compose -p lucent -f compose.yaml exec -T lucent node server/healthcheck.cjs >nul 2>nul
if not errorlevel 1 goto ready
set /a LUCENT_TRIES+=1
if %LUCENT_TRIES% GEQ 30 goto failed
timeout /t 1 /nobreak >nul
goto waitready
:ready
echo Lucent is ready: http://127.0.0.1:8080/local-library
echo Initial setup code, if this is the first launch:
docker compose -p lucent -f compose.yaml exec -T lucent node server/setup-code.cjs 2>nul
echo Already paired? Use your existing controller or Pair another device in Lucent.
echo Network access requires trusted HTTPS. See SECURE-SELF-HOSTING.md or use the desktop app phone setup.
start "" "http://127.0.0.1:8080/local-library"
pause
exit /b 0
:remote
echo Select a local Docker context. This launcher does not deploy to remote Docker hosts.
pause
exit /b 1
:missing
echo Start or install a Docker-compatible runtime, or use a Lucent desktop download instead.
pause
exit /b 1
:failed
echo Lucent could not start. Check the runtime and port 8080, then retry. Saved data was retained.
pause
exit /b 1
