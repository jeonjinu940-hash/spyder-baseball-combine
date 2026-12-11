# 컴바인 웹사이트 — 기기 세팅·점검 (회사 PC·노트북 공용, 여러 번 실행해도 안전)
#   실행: PowerShell에서
#   powershell -ExecutionPolicy Bypass -File "$env:OneDriveCommercial\컴바인 웹사이트\scripts\setup-windows.ps1"
#
# 구조 (2026-11-30~): 프로젝트 폴더는 회사 OneDrive "컴바인 웹사이트" 하나를 PC·노트북이 같이 쓴다.
#   - 코드·.git·운영 엑셀·현장 갤러리·아이디 파일 → OneDrive 가 두 기기에 똑같이 동기화
#   - 배포 기준은 GitHub main (push → Render 자동 배포)
#   - 기기마다 따로 필요한 것만 이 스크립트가 세팅: 개발 도구, GitHub 로그인, OneDrive "항상 이 기기에 유지"
#
# 1) Git · Node.js · GitHub CLI 확인/설치
# 2) GitHub 로그인 (기기당 1회, 브라우저에서 승인)
# 3) OneDrive 폴더 확인 + 오프라인 고정 + 동기화 충돌 파일 점검
# 4) git 최신화 · 패키지 설치 · 빌드
$ErrorActionPreference = 'Continue'
$Repo = 'jeonjinu940-hash/spyder-baseball-combine'

function Have($cmd) { [bool](Get-Command $cmd -ErrorAction SilentlyContinue) }
function Ok($m) { Write-Host "  ✔ $m" -ForegroundColor Green }
function Warn($m) { Write-Host "  ⚠ $m" -ForegroundColor Yellow }
$problems = @()

# 사용자 폴더에 직접 깐 도구(회사 PC 방식)도 PATH 에 추가
foreach ($p in "$env:LOCALAPPDATA\Programs\node", "$env:LOCALAPPDATA\Programs\git\cmd", "$env:LOCALAPPDATA\Programs\gh\bin") {
  if ((Test-Path $p) -and ($env:Path -notlike "*$p*")) { $env:Path = "$p;$env:Path" }
}

Write-Host "`n[1/4] 개발 도구" -ForegroundColor Cyan
foreach ($pkg in @(
    @{ cmd = 'git'; id = 'Git.Git' },
    @{ cmd = 'node'; id = 'OpenJS.NodeJS.LTS' },
    @{ cmd = 'gh'; id = 'GitHub.cli' })) {
  if (Have $pkg.cmd) { continue }
  if (-not (Have winget)) { throw 'winget이 없습니다. Microsoft Store에서 "앱 설치 관리자"를 설치한 뒤 다시 실행하세요.' }
  Write-Host "  - $($pkg.id) 설치 중..."
  winget install --id $pkg.id -e --silent --accept-package-agreements --accept-source-agreements | Out-Null
  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User') + ';' + $env:Path
}
Ok "git $((git --version) -replace 'git version ','') · node $(node -v) · gh $(((gh --version) | Select-Object -First 1) -replace 'gh version ','' -replace ' .*','')"

Write-Host "`n[2/4] GitHub 로그인" -ForegroundColor Cyan
gh auth status 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
  Write-Host '  브라우저가 열리면 화면의 코드를 입력하고 승인하세요. (GitHub 계정: jeonjinu940-hash)'
  gh auth login --hostname github.com --git-protocol https --web --scopes 'repo,workflow'
}
gh auth setup-git
$login = gh api user --jq '.login' 2>$null
if ($login) { Ok "GitHub: $login" } else { Warn 'GitHub 로그인 확인 실패'; $problems += 'GitHub 로그인' }
# 커밋 작성자 이름은 기기 전역 설정에만 (저장소 .git/config 는 OneDrive 로 두 기기가 같이 쓰므로 건드리지 않음)
if (-not (git config --global user.name)) { git config --global user.name 'mkt-ai' }
if (-not (git config --global user.email)) { git config --global user.email 'mkt-ai@users.noreply.github.com' }
git config --global core.quotepath false

Write-Host "`n[3/4] OneDrive 프로젝트 폴더" -ForegroundColor Cyan
$od = $env:OneDriveCommercial
if (-not $od -or -not (Test-Path $od)) { throw '회사 OneDrive(BrandsUniverse)가 이 기기에 없습니다. OneDrive 앱에 회사 계정으로 로그인한 뒤 다시 실행하세요.' }
$Target = Join-Path $od '컴바인 웹사이트'
$Ws = Join-Path $od 'AI 자동화'
if (-not (Test-Path (Join-Path $Target '.git'))) {
  # OneDrive 폴더에 직접 clone 하면 동기화와 충돌 → 내려올 때까지 기다리게 함
  throw "$Target 가 아직 이 기기에 내려오지 않았습니다. OneDrive 동기화가 끝난 뒤(작업 표시줄 OneDrive 아이콘 '최신 상태') 다시 실행하세요."
}
Ok "프로젝트: $Target"
# 파일 탐색기 '항상 이 디바이스에 유지' = attrib +P -U (온라인 전용 파일이면 빌드·기록 반영이 느리거나 실패)
attrib +P -U "$Target" /S /D 2>$null | Out-Null
Ok '컴바인 웹사이트 폴더: 항상 이 기기에 유지'
if (Test-Path $Ws) {
  foreach ($x in (Join-Path $Ws 'combine'), (Join-Path $Ws 'assets')) { if (Test-Path $x) { attrib +P -U "$x" /S /D 2>$null | Out-Null } }
  Get-ChildItem $Ws -Filter '*쿠폰 증정 명단*.xlsx' -File -ErrorAction SilentlyContinue | ForEach-Object { attrib +P -U "$($_.FullName)" 2>$null | Out-Null }
  if (Test-Path (Join-Path $Ws 'combine\visitors-config.js')) { Ok 'AI 워크스페이스 방문자 분석 설정 있음 (combine/visitors-config.js)' }
  else { Warn 'AI 자동화\combine\visitors-config.js 없음 — Visitors 대시보드가 안내만 표시됨'; $problems += 'visitors-config.js' }
} else { Warn 'AI 자동화 폴더가 아직 안 보임 (OneDrive 동기화 확인)' }

# OneDrive 동기화 충돌 사본 (예: "players-LAPTOP-AB12.json", "index (1).html") — 있으면 두 기기에서 같은 파일을 동시에 고친 것
$dupes = Get-ChildItem $Target -Recurse -File -ErrorAction SilentlyContinue |
  Where-Object { $_.FullName -notmatch '\\(node_modules|dist|\.git)\\' -and $_.BaseName -match '-(DESKTOP|LAPTOP|PC)-[A-Z0-9]+$|\(\d\)$' }
if ($dupes) { Warn "동기화 충돌 사본 $($dupes.Count)개 — 에이전트에게 확인 요청:"; $dupes | ForEach-Object { "     $($_.FullName.Substring($Target.Length + 1))" }; $problems += '충돌 사본' }
else { Ok '동기화 충돌 사본 없음' }

Write-Host "`n[4/4] 최신화 · 빌드" -ForegroundColor Cyan
Set-Location $Target
git fetch -q origin
$dirty = git status --porcelain --untracked-files=no
if ($dirty) {
  Warn '커밋 안 된 변경이 있습니다 (다른 기기에서 작업하다 push 안 했을 수 있음) — 에이전트에게 "커밋 안 된 변경 확인해줘" 요청:'
  $dirty | ForEach-Object { "     $_" }
  $problems += '커밋 안 된 변경'
} else {
  git pull --rebase -q
  Ok "git 최신: $(git log --oneline -1)"
}
$ahead = git rev-list --count origin/main..HEAD
if ([int]$ahead -gt 0) { Warn "push 안 된 커밋 $ahead 개 — 에이전트가 push 해야 배포됨"; $problems += 'push 안 됨' }
npm install --no-fund --no-audit --loglevel=error | Out-Null
npm run build --silent | Out-Null
if ($LASTEXITCODE -eq 0) { Ok '빌드 성공' } else { Warn '빌드 실패'; $problems += '빌드' }

Write-Host ''
if ($problems) { Write-Host "확인 필요: $($problems -join ', ')" -ForegroundColor Yellow }
else { Write-Host '완료! 이 기기에서 바로 작업할 수 있습니다.' -ForegroundColor Green }
Write-Host "Antigravity → File > Open Folder → $Target"
