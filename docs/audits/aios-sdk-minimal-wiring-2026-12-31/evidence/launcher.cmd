@echo off
setlocal DisableDelayedExpansion
rem ==========================================================================
rem AI OS - dedicated, isolated DeepSeek Harness sdk-minimal runtime (0.4.0-rc.1)
rem Wired 2026-12-31 under P-22 G-215 / T-920.
rem
rem - DSH_HOME is this directory (never the daily desktop ~/.dsh home).
rem - Working directory is the disposable workspace\ beside this script unless
rem   DSH_SDK_WORKSPACE is set.
rem - Model credentials are NOT stored here: the SDK initialize request selects
rem   the model, and the DeepSeek API key comes from DEEPSEEK_API_KEY in the
rem   launching environment (or an SDK-provided api_key/base_url override).
rem - The sdk-minimal shell policy is danger-full-access. Use only with an
rem   isolated workspace; do not point DSH_SDK_WORKSPACE at valuable data.
rem ==========================================================================

rem The shipped dsh launcher of the installed Desktop runtime can be overridden.
if not defined DSH_SDK_DSH_BIN set "DSH_SDK_DSH_BIN=%LOCALAPPDATA%\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd"
if not exist "%DSH_SDK_DSH_BIN%" (
  echo dsh-sdk-minimal: dsh launcher not found at "%DSH_SDK_DSH_BIN%"; set DSH_SDK_DSH_BIN 1>&2
  exit /b 1
)

rem Explicit DSH_HOME = this directory, without the trailing backslash.
set "DSH_HOME=%~dp0"
if "%DSH_HOME:~-1%"=="\" set "DSH_HOME=%DSH_HOME:~0,-1%"

rem Disposable workspace: the process cwd becomes the agent workspace root.
if not defined DSH_SDK_WORKSPACE set "DSH_SDK_WORKSPACE=%~dp0workspace"
if not exist "%DSH_SDK_WORKSPACE%" (
  echo dsh-sdk-minimal: workspace "%DSH_SDK_WORKSPACE%" does not exist 1>&2
  exit /b 1
)
cd /d "%DSH_SDK_WORKSPACE%" || exit /b 1

call "%DSH_SDK_DSH_BIN%" --profile sdk-minimal %*
exit /b %errorlevel%
