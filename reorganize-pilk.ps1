# ============================================================
# PILK — aplanko sutvarkymo scriptas
# ============================================================
# Paleidimas: atsidaryk PowerShell TAME PAČIAME aplanke (c:\code\pilk)
# ir paleisk:
#   .\reorganize-pilk.ps1
#
# Jei PowerShell neleidžia paleisti scripto ("running scripts is
# disabled"), pirma (administratoriaus PowerShell'e, VIENĄ kartą):
#   Set-ExecutionPolicy RemoteSigned -Scope CurrentUser
#
# Scriptas NIEKO netrina — tik perkelia failus (Move-Item) į
# naujus aplankus. Saugu paleisti pakartotinai (praleis failus,
# kurių nebėra senoje vietoje).
# ============================================================

Write-Host "PILK aplanko tvarkymas pradedamas..." -ForegroundColor Cyan

# Sukuriam naujus aplankus, jei jų dar nėra.
$folders = @("scripts", "data", "data\parse", "db", "db\migrations", "docs")
foreach ($f in $folders) {
    if (-not (Test-Path $f)) {
        New-Item -ItemType Directory -Path $f | Out-Null
        Write-Host "Sukurta: $f"
    }
}

function Move-IfExists($source, $destination) {
    if (Test-Path $source) {
        Move-Item -Path $source -Destination $destination -Force
        Write-Host "Perkelta: $source -> $destination" -ForegroundColor Green
    } else {
        Write-Host "Praleista (nerasta): $source" -ForegroundColor DarkGray
    }
}

# ------------------------------------------------------------
# 1) SCRIPTS — duomenų apdorojimo scriptai
# ------------------------------------------------------------
Move-IfExists "geocode-pipeline.js"      "scripts\geocode-pipeline.js"
Move-IfExists "daily-update.js"          "scripts\daily-update.js"
Move-IfExists "import-to-supabase.js"    "scripts\import-to-supabase.js"
Move-IfExists "sync-corrections-to-db.js" "scripts\sync-corrections-to-db.js"
Move-IfExists "get-place-ids.js"         "scripts\get-place-ids.js"
Move-IfExists "audit-locations.js"       "scripts\audit-locations.js"
Move-IfExists "osm-fuel-inspect.js"      "scripts\osm-fuel-inspect.js"
Move-IfExists "osm-places-inspect.js"    "scripts\osm-places-inspect.js"

# ------------------------------------------------------------
# 2) DATA — .json duomenų failai + žaliaviniai LEA failai
# ------------------------------------------------------------
Move-IfExists "cities.json"              "data\cities.json"
Move-IfExists "stations-slim.json"       "data\stations-slim.json"
Move-IfExists "stations-with-placeid.json" "data\stations-with-placeid.json"
Move-IfExists "osm-fuel.json"            "data\osm-fuel.json"
Move-IfExists "osm-places.json"          "data\osm-places.json"

# "parse" aplanko TURINYS perkeliamas į data\parse (pats aplankas jau sukurtas aukščiau)
if (Test-Path "parse") {
    Get-ChildItem -Path "parse" | ForEach-Object {
        Move-IfExists $_.FullName "data\parse\$($_.Name)"
    }
    # Ištrinam tuščią seną "parse" aplanką, jei jame nieko nebeliko.
    if ((Get-ChildItem -Path "parse" -ErrorAction SilentlyContinue).Count -eq 0) {
        Remove-Item "parse" -Force
        Write-Host "Pašalintas tuščias senas 'parse' aplankas." -ForegroundColor Green
    }
}

# ------------------------------------------------------------
# 3) DB — schema ir migracijos
# ------------------------------------------------------------
Move-IfExists "schema.sql"                       "db\schema.sql"
Move-IfExists "alerts-v2-migration.sql"          "db\migrations\alerts-v2-migration.sql"
Move-IfExists "security-fixes-migration.sql"     "db\migrations\security-fixes-migration.sql"

# ------------------------------------------------------------
# 4) DOCS — dokumentacija
# ------------------------------------------------------------
Move-IfExists "PROJECT_STATUS.md"  "docs\PROJECT_STATUS.md"
Move-IfExists "CLAUDE.md"          "docs\CLAUDE.md"
Move-IfExists "AGENTS.md"          "docs\AGENTS.md"
# README.md PALIEKAM ROOT'e sąmoningai — GitHub/Vercel/VS Code jo tikisi ten.

Write-Host ""
Write-Host "Baigta. Peržiūrėk aplanką ir patikrink, ar viskas atrodo tvarkingai." -ForegroundColor Cyan
Write-Host "SVARBU: notify-alerts.js šitame aplanke NEPALIESTAS - patikrink rankiniu" -ForegroundColor Yellow
Write-Host "budu, ar tai ta pati kopija kaip Downloads\pilk-notify, ar sena versija." -ForegroundColor Yellow