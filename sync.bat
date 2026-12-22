@echo off
setlocal

rem Sync https://github.com/yuda-lyu/w-data-aisetting (GitHub, public, branch master, no login needed) to this machine:
rem   repo skills\*   -> %USERPROFILE%\.claude\skills    (then npm i there)
rem   repo CLAUDE_global.md -> %USERPROFILE%\.claude\CLAUDE.md   (renamed on copy)
rem   repo hooks\*.mjs -> %USERPROFILE%\.claude\hooks
rem   repo settings_global.json -> %USERPROFILE%\.claude\settings.json (whole file replaced; the
rem   placeholder {{HOME}} is filled with this machine's user folder, so the template names no user;
rem   done by tools\install-settings.mjs; an invalid template aborts without writing; the previous
rem   settings.json is kept as settings.json.bak)
rem The global settings draft is named CLAUDE_global.md in the repo so that agents working
rem inside this repo do not auto-load it as the project's own CLAUDE.md.
rem Existing files are overwritten, nothing is deleted; remove obsolete skill folders manually.

set "REPO=https://github.com/yuda-lyu/w-data-aisetting.git"
set "BRANCH=master"
set "WORK=%~dp0tmp"
set "SRC=%WORK%\w-data-aisetting"
set "CLAUDE_HOME=%USERPROFILE%\.claude"
set "DST=%CLAUDE_HOME%\skills"

echo [1/7] create "%WORK%"
if exist "%SRC%" rmdir /s /q "%SRC%"
if not exist "%WORK%" mkdir "%WORK%"

echo [2/7] git clone %REPO% (branch %BRANCH%)
rem Connections to github.com sometimes stall for several seconds and fail
rem ("Failed to connect to github.com port 443 after 21xxx ms"), so the clone is tried up to
rem 5 times, waiting 15, 30, 45 and 60 seconds in between. The wait uses ping because timeout
rem fails when input is redirected.
set "TRY=1"
:clone
git clone --depth 1 -b %BRANCH% -c core.autocrlf=false "%REPO%" "%SRC%"
if not errorlevel 1 goto :cloned
if %TRY% geq 5 goto :fail
set /a WAIT=TRY*15
set /a PINGS=WAIT+1
echo git clone failed, attempt %TRY% of 5 - retrying in %WAIT% seconds...
if exist "%SRC%" rmdir /s /q "%SRC%"
ping -n %PINGS% 127.0.0.1 >nul
set /a TRY+=1
goto :clone
:cloned

echo [3/7] copy skills to "%DST%"
robocopy "%SRC%\skills" "%DST%" /E /R:2 /W:1 /NFL /NDL /NP /NJH
if errorlevel 8 goto :fail

echo [4/7] copy CLAUDE_global.md to "%CLAUDE_HOME%\CLAUDE.md"
if not exist "%CLAUDE_HOME%" mkdir "%CLAUDE_HOME%"
if not exist "%SRC%\CLAUDE_global.md" goto :fail
copy /Y "%SRC%\CLAUDE_global.md" "%CLAUDE_HOME%\CLAUDE.md" >nul
if errorlevel 1 goto :fail

echo [5/7] install hooks to "%CLAUDE_HOME%\hooks" and settings_global.json as settings.json
if not exist "%SRC%\tools\install-settings.mjs" goto :fail
if not exist "%SRC%\settings_global.json" goto :fail
node "%SRC%\tools\install-settings.mjs"
if errorlevel 1 goto :fail

echo [6/7] npm i and npm update in "%DST%"
rem npm i installs what is missing (fresh machine); npm update then upgrades every installed
rem package to the newest version allowed by package.json - npm i alone keeps old versions
rem that already satisfy the ranges, even without a lock file. The local lock is removed first.
rem package.json "allowScripts" approves the install scripts that npm 12 blocks by default.
rem Registry: skills\.npmrc (copied in step 3) points npm at the intranet Verdaccio, where the
rem own packages are published; it overrides this machine's npm settings inside the skills root.
rem Verdaccio unreachable = stop here: the required own package versions are only there.
if exist "%DST%\package-lock.json" del /q "%DST%\package-lock.json"
pushd "%DST%" || goto :fail
call npm ping >nul 2>&1
if errorlevel 1 (
  echo ERROR: the registry in "%DST%\.npmrc" is unreachable - connect to the intranet and run sync.bat again.
  popd
  goto :fail
)
call npm i
set "RC=%errorlevel%"
if "%RC%"=="0" call npm update
if "%RC%"=="0" set "RC=%errorlevel%"
popd
if not "%RC%"=="0" goto :fail
rem Report installed vs latest of each own package (wsemi, w-*); STALE lines need attention.
node "%SRC%\tools\report-skill-deps.mjs" "%DST%"
rem officecli (npm package) runs a native program that replaces itself with newer versions, bypassing
rem the version pinned in package.json; turn that off on this machine. Problems only print WARN.
node "%SRC%\tools\set-officecli.mjs" "%DST%"

echo [7/7] delete "%WORK%"
rmdir /s /q "%WORK%"

echo Done. Obsolete skill folders in "%DST%" are NOT removed - delete them manually.
pause
exit /b 0

:fail
rmdir /s /q "%WORK%" 2>nul
echo Failed, see messages above.
pause
exit /b 1
