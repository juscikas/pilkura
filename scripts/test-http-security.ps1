$baseUrl = "http://localhost:3000"

$tests = @(
    @{
        Name = "H01 - Notify without authorization"
        Args = @("/api/notify-alerts")
    },
    @{
        Name = "H02 - LEA without authorization"
        Args = @("/api/lea-check")
    },
    @{
        Name = "H03 - Notify Bearer undefined"
        Args = @(
            "-H",
            "Authorization: Bearer undefined",
            "/api/notify-alerts"
        )
    },
    @{
        Name = "H04 - LEA Bearer undefined"
        Args = @(
            "-H",
            "Authorization: Bearer undefined",
            "/api/lea-check"
        )
    },
    @{
        Name = "H05 - Telegram without authorization"
        Args = @(
            "-X",
            "POST",
            "/api/telegram-webhook"
        )
    },
    @{
        Name = "H06 - Telegram invalid secret"
        Args = @(
            "-X",
            "POST",
            "-H",
            "x-telegram-bot-api-secret-token: invalid-secret",
            "/api/telegram-webhook"
        )
    }
)

$passed = 0
$failed = 0

foreach ($test in $tests) {
    $requestArgs = @($test.Args)

    $lastIndex = $requestArgs.Count - 1

    $requestArgs[$lastIndex] =
        $baseUrl + $requestArgs[$lastIndex]

    $status = & curl.exe `
        -s `
        --max-time 10 `
        -o NUL `
        -w "%{http_code}" `
        @requestArgs

    if ($LASTEXITCODE -eq 0 -and $status -eq "401") {
        Write-Host ($test.Name + ": PASS") -ForegroundColor Green
        $passed++
    }
    else {
        Write-Host (
            $test.Name + ": FAIL (HTTP " + $status + ")"
        ) -ForegroundColor Red

        $failed++
    }
}

Write-Host ""
Write-Host ("Passed: " + $passed)
Write-Host ("Failed: " + $failed)
Write-Host ("Total: " + $tests.Count)

if ($failed -gt 0) {
    exit 1
}

exit 0