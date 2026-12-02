@echo off
cd /d "%~dp0"
setlocal
set "LUCENT_DOCKER_ENDPOINT=%DOCKER_HOST%"
if not defined LUCENT_DOCKER_ENDPOINT for /f "delims=" %%I in ('docker context inspect --format "{{.Endpoints.docker.Host}}"') do set "LUCENT_DOCKER_ENDPOINT=%%I"
setlocal EnableDelayedExpansion
echo(!LUCENT_DOCKER_ENDPOINT!| findstr /B /C:"npipe://" /C:"unix://" /C:"tcp://127.0.0.1:" /C:"tcp://localhost:" >nul
if errorlevel 1 (endlocal & goto remote)
endlocal
docker compose -p lucent -f compose.yaml -f compose.lan.yaml stop
echo Lucent stopped. Saved services and pairing remain in the data volume.
pause

exit /b 0
:remote
echo Select the local Docker context used to start Lucent.
pause
exit /b 1
