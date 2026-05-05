#!/bin/bash

# Input browser with chromium | firefox | webkit #
browser=chromium

# Input tags with tags on feature file (use * to separate AND, use , to separate OR)
tags=@root-tag*@web

# Input environment with local | staging | production #
environment=local

# Input language with en | id #
translation=en

# Input headless with true or false (remote mode not supported) #
headless=true

# Input multiple instance with true or false
multipleInstance=false

# Input automatically open report with true or false
autoOpenReport=true

# Input run mode: local (laptop) or remote (pc server) #
runMode=remote

# Input remote server endpoint (used when runMode=remote, e.g., http://mini-pc-server.taila320b3.ts.net:3003) #
# Auto-set cdpEndpoint based on runMode and browser
if [ "$runMode" = "remote" ]; then
  # Set CDP endpoint berdasarkan browser yang dipilih (HTTP port untuk Docker)
  case "$browser" in
    chromium)
      cdpEndpoint="http://mini-pc-server.taila320b3.ts.net:3003"
      ;;
    firefox)
      cdpEndpoint="ws://mini-pc-server.taila320b3.ts.net:3004"
      ;;
    webkit)
      cdpEndpoint="ws://mini-pc-server.taila320b3.ts.net:3005"
      ;;
    *)
      cdpEndpoint="http://mini-pc-server.taila320b3.ts.net:3003"
      ;;
  esac
else
  cdpEndpoint=""
fi

#############################################################################
####################### Please Don't Change #################################
#############################################################################

## Set Environment Properties
export ENV=$environment

## Set Translation
export TRANS=$translation

## Set Browser
export BROWSER=$browser

## Set Headless Mode
export HEADLESS=$headless

## Set Remote Mode
export RUN_MODE=$runMode
if [ "$runMode" = "remote" ] && [ -n "$cdpEndpoint" ]; then
  export CDP_ENDPOINT=$cdpEndpoint
fi

## Set Instance Single or Multiple (dynamically based on matching feature files)
if [ "$multipleInstance" = "true" ]; then
  # For OR tags (comma-separated): count files that have ANY of the tags
  # For AND tags (asterisk-separated): count files that have ALL the tags
  
  # Check if tags contain comma (OR operator)
  if echo "$tags" | grep -q ","; then
    # OR case: count files containing ANY of the comma-separated tags
    # Replace commas with pipes for grep alternation
    tagPattern=$(echo "$tags" | sed 's/,/|/g' | sed 's/\*//g' | sed 's/ //g')
    export MAX_INSTANCES=$(grep -rE "$tagPattern" src/test/resources/features --include="*.feature" -l | sort -u | wc -l)
  else
    # AND case or single tag: count files containing the tag
    tagPattern=$(echo "$tags" | sed 's/\*/ /g' | sed 's/ //g')
    export MAX_INSTANCES=$(grep -rE "$tagPattern" src/test/resources/features --include="*.feature" -l | sort -u | wc -l)
  fi
  
  # Fallback: if no files found, count all files
  if [ "$MAX_INSTANCES" -lt 1 ]; then
    export MAX_INSTANCES=$(find src/test/resources/features -name "*.feature" -type f 2>/dev/null | wc -l)
  fi
  
  # Cap MAX_INSTANCES to maximum 10 to prevent system overload
  MAX_INSTANCES_LIMIT=10
  if [ "$MAX_INSTANCES" -gt "$MAX_INSTANCES_LIMIT" ]; then
    export MAX_INSTANCES=$MAX_INSTANCES_LIMIT
  fi
else
  export MAX_INSTANCES=1
fi

# Detect OS
os_type=$(uname -s)

case "$os_type" in
"Darwin")
  OS_TYPE="macOS"
  ;;
"Linux")
  OS_TYPE="Linux"
  ;;
*MINGW* | "CYGWIN" | "MINGW" | "MSYS")
  OS_TYPE="Windows"
  ;;
"WSL")
  OS_TYPE="Windows (WSL)"
  ;;
*)
  OS_TYPE="Unknown"
  ;;
esac

echo "Your Operating System: $(uname -s) -> $OS_TYPE"

# Remove test results
case "$OS_TYPE" in
"Linux" | "macOS")
  rm -rf ./test-results/* ./playwright-report/* ./allure-results/* ./allure-report/*
  ;;
"Windows" | "Windows (WSL)")
  powershell.exe -Command "Remove-Item -Recurse -Force .\\test-results\\*" 2>/dev/null || true
  powershell.exe -Command "Remove-Item -Recurse -Force .\\playwright-report\\*" 2>/dev/null || true
  powershell.exe -Command "Remove-Item -Recurse -Force .\\allure-results\\*" 2>/dev/null || true
  powershell.exe -Command "Remove-Item -Recurse -Force .\\allure-report\\*" 2>/dev/null || true
  ;;
*)
  echo "Unknown OS, cannot continue."
  exit 1
  ;;
esac

## Transform tags from WebdriverIO format to Cucumber format
## * -> and, , -> or, # -> not
tagsRun=$(echo "$tags" | sed 's/\*/ and /g' | sed 's/,/ or /g' | sed 's/#/ not /g')

## Execute Cucumber tests with Playwright
echo ""
echo "=========================================="
echo "Running Cucumber tests with Playwright"
echo "Run Mode         : $runMode"
if [ "$runMode" = "remote" ]; then
  echo "Remote Endpoint  : $cdpEndpoint"
fi
echo "Browser          : $browser"
echo "Headless         : $headless"
echo "Instances        : $MAX_INSTANCES"
echo "Tags (input)     : $tags"
echo "Tags (run)       : $tagsRun"
echo "Environment      : $environment"
echo "Language         : $translation"
echo "Auto Open Report : $autoOpenReport"
echo "=========================================="
echo ""

# Run Cucumber with config file
npx cucumber-js --config cucumber.js --tags "$tagsRun"

TEST_EXIT_CODE=$?

echo ""
echo "Test execution completed with exit code: $TEST_EXIT_CODE"
echo ""

# Open Cucumber HTML report if configured
if [ "$autoOpenReport" = "true" ]; then
  REPORT_FILE="./test-results/cucumber-report.html"

  if [ -f "$REPORT_FILE" ]; then
    echo "Opening Cucumber report at $REPORT_FILE"

    case "$OS_TYPE" in
    "Linux")
      xdg-open "$REPORT_FILE"
      ;;
    "macOS")
      open "$REPORT_FILE"
      ;;
    "Windows")
      start "" "$REPORT_FILE"
      ;;
    "Windows (WSL)")
      explorer.exe "$(wslpath -w $(pwd))/test-results/cucumber-report.html"
      ;;
    *)
      echo "Cannot open report automatically. Please open it manually at $REPORT_FILE"
      ;;
    esac
  else
    echo "Report file not found at $REPORT_FILE"
  fi
fi

exit $TEST_EXIT_CODE
