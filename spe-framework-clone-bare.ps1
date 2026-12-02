[CmdletBinding(DefaultParameterSetName="Workspace")]
param(
    [ValidateNotNullOrEmpty()][string]$Branch,
    [ValidateNotNullOrEmpty()][string]$Policy,
    [Parameter(ParameterSetName="Route")][switch]$ShowRoute,
    [Parameter(Mandatory, ParameterSetName="Candidate")][string]$PrWorktree
)

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false
$fetchPattern = '+refs/heads/*:refs/remotes/origin/*'
$comparison = [StringComparison]::OrdinalIgnoreCase

function Assert-PathPart([string]$Part) {
    if ($Part -cnotmatch '\A[A-Za-z0-9][A-Za-z0-9._-]*\z' -or $Part.EndsWith('.') -or
        $Part -match '^(CON|PRN|AUX|NUL|COM[0-9]|LPT[0-9])(\.|$)') {
        throw "Invalid path component '$Part'"
    }
}

function Read-BranchPolicy {
    if ($Policy) {
        $config = Get-Content -LiteralPath $Policy -Raw -Encoding UTF8 | ConvertFrom-Json
    } else {
        # The standalone SPE entry carries its project policy even before a checkout exists.
        $config = [pscustomobject]@{
            origin = 'https://github.com/MJ-AgentLab/spe-framework.git'
            workspace = 'spe-framework'
            longLived = @('main')
            requireIssue = $true
            oneMainPrPerIssue = $true
            childPrTarget = 'parent-head'
            routes = @([pscustomobject]@{
                name = 'task'; source = '(feature|fix|docs|chore)/[1-9][0-9]*-[a-z0-9]+(?:-[a-z0-9]+)*'
                action = 'task'; baseline = 'main'; prTarget = 'main'
            })
        }
    }
    Assert-PathPart $config.workspace
    if ($config.origin -isnot [string] -or $config.origin -cnotmatch '\A(?:https|ssh|file)://[^\s]+\z' -or
        $config.longLived -isnot [array] -or $config.longLived.Count -eq 0 -or
        $config.routes -isnot [array] -or $config.routes.Count -eq 0 -or
        $config.requireIssue -isnot [bool] -or $config.oneMainPrPerIssue -isnot [bool] -or
        ($config.childPrTarget -and $config.childPrTarget -cne 'parent-head')) {
        throw 'Invalid branch policy: check origin, longLived, routes and Issue/child PR settings'
    }
    $seen = @{}
    foreach ($name in $config.longLived) {
        Assert-PathPart $name
        $null = Invoke-Git @('check-ref-format', '--branch', $name)
        if ($seen.ContainsKey($name) -or $name -ieq 'HEAD') { throw "Invalid or duplicate long-lived branch '$name'" }
        $seen[$name] = $true
    }
    foreach ($rule in $config.routes) {
        if (-not $rule.name -or -not $rule.source -or $rule.action -cnotin @('task','existing') -or
            $rule.baseline -cnotin $config.longLived -or $rule.prTarget -cnotin $config.longLived) {
            throw "Invalid route '$($rule.name)'"
        }
        $null = [regex]::new('\A(?:' + $rule.source + ')\z')
    }
    return $config
}

function Resolve-BranchRoute($Config, [string]$Name) {
    foreach ($part in $Name.Split('/')) { Assert-PathPart $part }
    $null = Invoke-Git @('check-ref-format', '--branch', $Name)
    $permanent = $Config.longLived -ccontains $Name
    $rules = @($Config.routes | Where-Object {
        [regex]::IsMatch($Name, '\A(?:' + $_.source + ')\z', [Text.RegularExpressions.RegexOptions]::CultureInvariant,
            [TimeSpan]::FromMilliseconds(500))
    })
    if ($rules.Count -gt 1 -or ($rules.Count -eq 0 -and -not $permanent)) {
        throw "Invalid branch '$Name' for '$workspace': expected exactly one matching policy route"
    }
    $rule = $rules | Select-Object -First 1
    if ($rule -and (($rule.action -ceq 'existing') -ne $permanent -or
        ($permanent -and $rule.baseline -cne $Name) -or $rule.prTarget -ceq $Name)) {
        throw "Invalid route '$($rule.name)' for '$Name': check existing source, baseline and PR target"
    }
    return [pscustomobject]@{
        origin = $Config.origin; branch = $Name; route = $rule.name
        action = if ($permanent) { 'existing' } else { 'task' }
        baseline = if ($permanent) { $Name } else { $rule.baseline }
        prTarget = $rule.prTarget; requireIssue = $Config.requireIssue
        oneMainPrPerIssue = $Config.oneMainPrPerIssue; childPrTarget = $Config.childPrTarget
    }
}

function Invoke-Git([string[]]$Arguments, [int[]]$AllowedCodes = @(0)) {
    $ErrorActionPreference = 'Continue'
    $output = @(& $gitExecutable --no-optional-locks -c core.quotePath=false @Arguments 2>&1)
    $code = $LASTEXITCODE
    if ($AllowedCodes -notcontains $code) {
        throw "Git failed ($code) in '$workspace': git $($Arguments -join ' ')`n$($output -join "`n")"
    }
    return [pscustomobject]@{
        Code = $code
        Lines = @($output | Where-Object { $_ -is [string] })
    }
}

function Get-FullPath([string]$Path) {
    return [IO.Path]::GetFullPath($Path).TrimEnd([IO.Path]::DirectorySeparatorChar, [IO.Path]::AltDirectorySeparatorChar)
}

function Get-PlainPath([string]$Path) {
    # Enumerating each parent distinguishes an absent entry from an alias or a reparse point.
    $fullPath = Get-FullPath $Path
    $root = [IO.Path]::GetPathRoot($fullPath)
    $current = Get-Item -LiteralPath $root -Force
    foreach ($part in ($fullPath.Substring($root.Length) -split '[\\/]')) {
        if (-not $current.PSIsContainer) {
            throw "Path ancestor is not a directory: '$($current.FullName)'"
        }
        $entries = @(Get-ChildItem -LiteralPath $current.FullName -Filter $part -Force |
            Where-Object { [string]::Equals($_.Name, $part, $comparison) })
        if ($entries.Count -eq 0) { return $null }
        if ($entries.Count -ne 1 -or $entries[0].Name -cne $part) {
            throw "Path has conflicting letter case: '$(Join-Path $current.FullName $part)'"
        }
        $current = $entries[0]
        if ($current.Attributes -band [IO.FileAttributes]::ReparsePoint) {
            throw "Reparse point in path: '$($current.FullName)'"
        }
    }
    return $current
}

function Get-Worktrees {
    $listing = (Invoke-Git @("--git-dir=$bare", 'worktree', 'list', '--porcelain', '-z')).Lines -join "`n"
    foreach ($record in ($listing -split "`0`0")) {
        $fields = $record -split "`0"
        if ($fields[0] -cmatch '^worktree (.+)$') {
            $path = Get-FullPath $Matches[1]
            $ref = $null
            foreach ($field in $fields) {
                if ($field -cmatch '^branch (.+)$') { $ref = $Matches[1] }
            }
            [pscustomobject]@{ Path = $path; Ref = $ref; Bare = $fields -ccontains 'bare' }
        }
    }
}

function Test-Overlap([string]$Left, [string]$Right, [string]$Separator) {
    return $Left.Equals($Right, $comparison) -or
        $Left.StartsWith($Right + $Separator, $comparison) -or
        $Right.StartsWith($Left + $Separator, $comparison)
}

function Get-Upstream([string]$Name) {
    return (Invoke-Git @("--git-dir=$bare", 'for-each-ref', '--format=%(upstream)', "refs/heads/$Name")).Lines |
        Select-Object -First 1
}

function Test-UpstreamConfigured([string]$Name) {
    foreach ($setting in @('remote', 'merge')) {
        if ((Invoke-Git @("--git-dir=$bare", 'config', '--get', "branch.$Name.$setting") @(0, 1)).Code -eq 0) {
            return $true
        }
    }
    return $false
}

function Get-Target([string]$Name, [string]$NominalPath, [object[]]$Trees, [string[]]$Refs) {
    $ref = "refs/heads/$Name"
    $remoteRef = "refs/remotes/origin/$Name"
    foreach ($otherRef in $Refs) {
        if (($otherRef -cne $ref -and (Test-Overlap $otherRef $ref '/')) -or
            ($otherRef -cne $remoteRef -and (Test-Overlap $otherRef $remoteRef '/'))) {
            throw "Reference '$otherRef' conflicts with '$ref' or '$remoteRef' at '$NominalPath'"
        }
    }
    $attached = @($Trees | Where-Object { $_.Ref -ceq $ref })
    if ($attached.Count -gt 1) { throw "Multiple worktrees are registered for '$ref' at '$NominalPath'" }
    $path = $NominalPath
    if ($attached.Count -eq 1) {
        $path = $attached[0].Path
        if ($Name -cin $config.longLived) {
            if (-not $path.Equals($NominalPath, $comparison)) {
                throw "Long-lived branch '$Name' is registered at '$path' instead of '$NominalPath'"
            }
            $path = $NominalPath
        }
    }
    foreach ($tree in $Trees) {
        if ($tree.Ref -ceq $ref) { continue }
        if ((Test-Overlap $tree.Path $path ([string][IO.Path]::DirectorySeparatorChar)) -or
            ($tree.Ref -and $tree.Ref -ieq $ref)) {
            throw "Registered worktree '$($tree.Path)' conflicts with '$path' for '$ref'"
        }
    }
    $entry = Get-PlainPath $path
    if ($attached.Count -eq 0) {
        if ($entry) { throw "Worktree path is already occupied: '$path'" }
        for ($parent = Split-Path -Parent $path; $parent -and $parent -cne $workspace; $parent = Split-Path -Parent $parent) {
            if ((Get-PlainPath (Join-Path $parent '.git')) -or
                (Invoke-Git @('rev-parse', '--resolve-git-dir', $parent) @(0, 128)).Code -eq 0) {
                throw "Worktree path is inside another Git repository: '$parent'"
            }
        }
    } else {
        $worktreePointer = Get-PlainPath (Join-Path $path '.git')
        if ($Refs -cnotcontains $ref -or -not $entry -or -not $entry.PSIsContainer -or
            -not $worktreePointer -or $worktreePointer.PSIsContainer) {
            throw "Registered worktree has no valid checkout at '$path'"
        }
        $localGit = Get-FullPath ((Invoke-Git @('-C', $path, 'rev-parse', '--absolute-git-dir')).Lines[0])
        $common = Get-FullPath ((Invoke-Git @('-C', $path, 'rev-parse', '--path-format=absolute', '--git-common-dir')).Lines[0])
        $top = Get-FullPath ((Invoke-Git @('-C', $path, 'rev-parse', '--show-toplevel')).Lines[0])
        $checkedOut = (Invoke-Git @('-C', $path, 'symbolic-ref', 'HEAD')).Lines[0]
        if (-not $common.Equals($bare, $comparison) -or -not $top.Equals($path, $comparison) -or
            -not (Split-Path -Parent $localGit).Equals((Join-Path $bare 'worktrees'), $comparison) -or
            -not (Get-PlainPath $localGit) -or $checkedOut -cne $ref) {
            throw "Registered worktree '$path' is not a checkout of '$ref' from '$bare'"
        }
    }
    return [pscustomobject]@{ Name = $Name; Path = $path; Attached = $attached.Count -eq 1; Local = $Refs -ccontains $ref }
}

function Assert-Workspace {
    $bareEntry = Get-PlainPath $bare
    $pointerEntry = Get-PlainPath $pointer
    if (-not $bareEntry -or -not $bareEntry.PSIsContainer -or -not $pointerEntry -or $pointerEntry.PSIsContainer) {
        throw "Expected a bare directory '$bare' and a .git pointer file '$pointer'"
    }
    $pointerText = [IO.File]::ReadAllText($pointer)
    if ($pointerText -cnotmatch '\Agitdir: ([^\r\n]+)\r?\n?\z') {
        throw "Invalid gitdir pointer: '$pointer'"
    }
    $destination = $Matches[1]
    if (-not [IO.Path]::IsPathRooted($destination)) { $destination = Join-Path $workspace $destination }
    if (-not (Get-FullPath $destination).Equals($bare, $comparison)) {
        throw "Gitdir pointer '$pointer' does not resolve to '$bare'"
    }
    $directory = (Invoke-Git @('-C', $workspace, 'rev-parse', '--path-format=absolute', '--git-common-dir')).Lines[0]
    $isBare = (Invoke-Git @("--git-dir=$bare", 'rev-parse', '--is-bare-repository')).Lines[0]
    if ($isBare -cne 'true' -or -not (Get-FullPath $directory).Equals($bare, $comparison)) {
        throw "Expected the common Git directory to be the bare repository '$bare'"
    }
    foreach ($scope in @('local', 'effective')) {
        $configArgs = @("--git-dir=$bare", 'config')
        if ($scope -eq 'local') { $configArgs += '--local' }
        $raw = (Invoke-Git ($configArgs + @('--get-all', 'remote.origin.url')) @(0, 1)).Lines
        if ($raw.Count -ne 1 -or $raw[0] -cne $origin) {
            throw "Unexpected $scope origin for '$bare'; expected '$origin'"
        }
    }
    $pushUrls = (Invoke-Git @("--git-dir=$bare", 'config', '--get-all', 'remote.origin.pushurl') @(0, 1)).Lines
    if ($pushUrls.Count -gt 1 -or ($pushUrls.Count -eq 1 -and $pushUrls[0] -cne $origin)) {
        throw "Unexpected explicit origin push URL for '$bare'; expected '$origin'"
    }
    $remoteFetch = (Invoke-Git @("--git-dir=$bare", 'config', '--get-all', 'remote.origin.fetch') @(0, 1)).Lines
    if ($remoteFetch -cnotcontains $fetchPattern) {
        throw "Missing origin fetch mapping '$fetchPattern' in '$bare'"
    }
}

function Add-Target($Target, [string]$TrackingRef, [string]$Commit) {
    if ($Target.Attached) { return }
    if ($Target.Local) {
        $null = Invoke-Git @("--git-dir=$bare", 'worktree', 'add', '--quiet', '--no-guess-remote',
            '--', $Target.Path, $Target.Name)
    } elseif ($TrackingRef) {
        $null = Invoke-Git @("--git-dir=$bare", 'worktree', 'add', '--quiet', '--track', '-b', $Target.Name,
            '--', $Target.Path, $TrackingRef)
    } else {
        $null = Invoke-Git @("--git-dir=$bare", 'worktree', 'add', '--quiet', '--no-track', '-b', $Target.Name,
            '--', $Target.Path, $Commit)
    }
}

$savedEncoding = [Console]::OutputEncoding
$workspaceMutex = $null
$ownsWorkspaceMutex = $false
try {
    [Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
    $gitExecutable = (Get-Command git -CommandType Application | Select-Object -First 1).Source
    foreach ($name in @('GIT_DIR', 'GIT_COMMON_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_OBJECT_DIRECTORY', 'GIT_NAMESPACE')) {
        if ([Environment]::GetEnvironmentVariable($name)) { throw "Remove $name before accessing '$workspace'" }
    }
    $config = Read-BranchPolicy
    $origin = $config.origin
    $workspace = Join-Path $PSScriptRoot $config.workspace
    $bare = Join-Path $workspace '.bare'
    $pointer = Join-Path $workspace '.git'
    if ($PrWorktree) {
        $root = Get-FullPath (Get-Item -LiteralPath $PrWorktree).FullName
        $top = Get-FullPath (Invoke-Git @('-C', $root, 'rev-parse', '--show-toplevel')).Lines[0]
        if (-not $root.Equals($top, $comparison)) { throw "Expected the worktree root '$top', received '$root'" }
        $localRef = (Invoke-Git @('-C', $root, 'symbolic-ref', '--quiet', 'HEAD')).Lines[0]
        if (-not $localRef.StartsWith('refs/heads/', [StringComparison]::Ordinal)) { throw "Expected a local branch at '$root'" }
        $source = $localRef.Substring('refs/heads/'.Length)
        if ($Branch -and $Branch -cne $source) { throw "Expected '$Branch', checked out '$source'" }
        $route = Resolve-BranchRoute $config $source
        if (-not $route.prTarget) { throw "No PR target in the policy for '$source'" }
        foreach ($direction in @('fetch','push')) {
            $argsForUrl = @('-C', $root, 'remote', 'get-url', '--all')
            if ($direction -eq 'push') { $argsForUrl += '--push' }
            $urls = (Invoke-Git ($argsForUrl + 'origin')).Lines
            if ($urls.Count -ne 1 -or $urls[0] -cne $origin) { throw "Unexpected origin at '$root'; expected '$origin'" }
        }
        $head = (Invoke-Git @('-C', $root, 'rev-parse', '--verify', 'HEAD^{commit}')).Lines[0]
        $ref = "refs/heads/$source"
        $published = (Invoke-Git @('-C', $root, 'ls-remote', '--refs', '--exit-code', 'origin', $ref)).Lines
        if ($published.Count -ne 1 -or $published[0] -cne "$head`t$ref") { throw "Push and verify '$ref' at '$head' before proposing the PR" }
        $currentRef = (Invoke-Git @('-C', $root, 'symbolic-ref', 'HEAD')).Lines[0]
        $currentHead = (Invoke-Git @('-C', $root, 'rev-parse', '--verify', 'HEAD^{commit}')).Lines[0]
        if ($currentRef -cne $ref -or $currentHead -cne $head) {
            throw "Worktree '$root' changed during remote verification; read the candidate again"
        }
        $route | Add-Member -NotePropertyMembers @{worktree=$root; head=$head}
        $route | ConvertTo-Json -Compress
        return
    }
    if (-not $Branch) { $Branch = $config.longLived[0] }
    $route = Resolve-BranchRoute $config $Branch
    if ($ShowRoute) { $route | ConvertTo-Json -Compress; return }
    $taskPath = Join-Path $workspace ($Branch.Replace('/', [IO.Path]::DirectorySeparatorChar))
    # Keep independent invocations from racing the shared remote-tracking refs.
    $hasher = [Security.Cryptography.SHA256]::Create()
    try {
        $workspaceBytes = [Text.Encoding]::UTF8.GetBytes((Get-FullPath $workspace).ToUpperInvariant())
        $workspaceKey = [BitConverter]::ToString($hasher.ComputeHash($workspaceBytes)).Replace('-', '')
    } finally { $hasher.Dispose() }
    $workspaceMutex = [Threading.Mutex]::new($false, "SPE.Workspace.$workspaceKey")
    try {
        $ownsWorkspaceMutex = $workspaceMutex.WaitOne(0)
    } catch [Threading.AbandonedMutexException] {
        $ownsWorkspaceMutex = $true
    }
    if (-not $ownsWorkspaceMutex) { throw "Another SPE initializer is using '$workspace'; retry after it exits" }

    $workspaceEntry = Get-PlainPath $workspace
    $trees = @()
    $refs = @()
    if ($workspaceEntry) {
        Assert-Workspace
        $trees = @(Get-Worktrees)
        $refs = (Invoke-Git @("--git-dir=$bare", 'for-each-ref', '--format=%(refname)', 'refs/heads', 'refs/remotes/origin')).Lines
    }
    $permanent = @{}
    $needsFetch = $false
    foreach ($name in $config.longLived) {
        $nominal = Join-Path $workspace $name
        if ($name -cne $Branch -and (Test-Overlap $nominal $taskPath ([string][IO.Path]::DirectorySeparatorChar))) {
            throw "Task path '$taskPath' conflicts with long-lived branch at '$nominal'"
        }
        $item = Get-Target $name $nominal $trees $refs
        $tracking = if ($item.Local) { Get-Upstream $name }
        if (($tracking -and $tracking -cne "refs/remotes/origin/$name") -or
            ($item.Local -and -not $tracking -and (Test-UpstreamConfigured $name))) {
            throw "Unexpected upstream for '$name' at '$nominal'; expected 'origin/$name'"
        }
        $permanent[$name] = $item
        if (-not $item.Attached -or -not $tracking) { $needsFetch = $true }
    }
    $target = if ($route.action -ceq 'existing') { $permanent[$Branch] } else { Get-Target $Branch $taskPath $trees $refs }

    if (-not $workspaceEntry) {
        $null = New-Item -ItemType Directory -Path $workspace
        $null = Invoke-Git @('init', '--bare', "--initial-branch=$($config.longLived[0])", '--template=', $bare)
        $null = Invoke-Git @("--git-dir=$bare", 'remote', 'add', 'origin', $origin)
        $stream = [IO.File]::Open($pointer, [IO.FileMode]::CreateNew)
        try {
            $bytes = [Text.Encoding]::ASCII.GetBytes("gitdir: ./.bare`n")
            $stream.Write($bytes, 0, $bytes.Length)
        } finally { $stream.Dispose() }
        Assert-Workspace
    }

    $fetched = @{}
    $taskRemote = $null
    if ($needsFetch -or -not $target.Attached) {
        $fetch = @("--git-dir=$bare", 'fetch', '--atomic', '--no-tags', '--no-recurse-submodules', '--refmap=', 'origin')
        foreach ($name in $config.longLived) {
            $fetch += "+refs/heads/${name}:refs/remotes/origin/$name"
        }
        if ($route.action -ceq 'task' -and -not $target.Attached) {
            $heads = (Invoke-Git @("--git-dir=$bare", 'ls-remote', '--heads', 'origin', "refs/heads/$Branch")).Lines
            foreach ($line in $heads) {
                if (($line -split "`t", 2)[1] -ceq "refs/heads/$Branch") {
                    $taskRemote = "refs/remotes/origin/$Branch"
                    $fetch += "+refs/heads/${Branch}:${taskRemote}"
                }
            }
        }
        $null = Invoke-Git $fetch
        foreach ($name in $config.longLived) {
            $remote = "refs/remotes/origin/$name"
            $fetched[$name] = (Invoke-Git @("--git-dir=$bare", 'rev-parse', '--verify', "$remote^{commit}")).Lines[0]
            $item = $permanent[$name]
            if ($item.Local -and -not (Get-Upstream $name)) {
                $null = Invoke-Git @("--git-dir=$bare", 'branch', "--set-upstream-to=$remote", $name)
            }
            Add-Target $item $remote $fetched[$name]
        }
        if ($route.action -ceq 'task') {
            if (-not $target.Attached -and $target.Local -and $taskRemote -and -not (Test-UpstreamConfigured $Branch)) {
                $null = Invoke-Git @("--git-dir=$bare", 'branch', "--set-upstream-to=$taskRemote", $Branch)
            }
            Add-Target $target $taskRemote $fetched[$route.baseline]
        }
    }

    $head = (Invoke-Git @('-C', $target.Path, 'rev-parse', '--verify', 'HEAD^{commit}')).Lines[0]
    $upstream = Get-Upstream $Branch
    $status = (Invoke-Git @('-C', $target.Path, 'status', '--porcelain=v1', '--untracked-files=all')).Lines
    [ordered]@{
        workspace = $workspace
        branch = $Branch
        worktree = $target.Path
        head = $head
        upstream = if ($upstream) { $upstream -creplace '^refs/(remotes|heads)/', '' } else { $null }
        fetchedMain = $fetched['main']
        baseline = $route.baseline
        fetchedBaseline = $fetched[$route.baseline]
        prTarget = $route.prTarget
        status = @($status)
    } | ConvertTo-Json -Compress
} catch {
    [Console]::Error.WriteLine($_.Exception.Message)
    exit 1
} finally {
    if ($ownsWorkspaceMutex) { $workspaceMutex.ReleaseMutex() }
    if ($workspaceMutex) { $workspaceMutex.Dispose() }
    [Console]::OutputEncoding = $savedEncoding
}
