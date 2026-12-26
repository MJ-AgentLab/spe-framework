[CmdletBinding(DefaultParameterSetName="Workspace")]
param(
    [ValidateNotNullOrEmpty()][string]$Branch,
    [ValidateNotNullOrEmpty()][string]$Policy,
    [ValidateNotNullOrEmpty()][string]$Task,
    [Alias('Target')][ValidateNotNullOrEmpty()][string]$IntegrationTarget,
    [Parameter(ParameterSetName="Route")][switch]$ShowRoute,
    [Parameter(Mandatory, ParameterSetName="Candidate")][string]$PrWorktree
)

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false
$fetchPattern = '+refs/heads/*:refs/remotes/origin/*'
$comparison = [StringComparison]::OrdinalIgnoreCase
$releasePattern = '\Arelease/[A-Za-z0-9]+(?:[._-][A-Za-z0-9]+)*\z'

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
    if ($config -isnot [pscustomobject] -or $config.workspace -isnot [string]) { throw 'Invalid branch policy' }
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
    if ($config.PSObject.Properties['model']) {
        Assert-FlowPolicy $config
    } elseif ($Task -or $IntegrationTarget -or @($config.routes | Where-Object {
        $_.PSObject.Properties['followUpTargets'] -or $_.PSObject.Properties['includeAffectedReleases']
    }).Count) {
        throw 'An explicit model is required for task records or additional targets'
    }
    return $config
}

# Explicit profiles narrow the legacy regex format. A moved branch must not
# silently turn an existing-source release into a new task (or the reverse).
function Assert-FlowPolicy($Config) {
    $dual = $Config.model -ceq 'git-flow'
    $lines = if ($dual) { 'develop,main' } else { 'main' }
    $names = if ($dual) { 'hotfix,release,task' } else { 'task' }
    if ($Config.model -isnot [string] -or $Config.model -cnotin 'github-flow','git-flow' -or
        (($Config.longLived | Sort-Object) -join ',') -cne $lines -or
        (($Config.routes.name | Sort-Object) -join ',') -cne $names) {
        throw 'Invalid model, long-lived branches or route names'
    }
    $normal = if ($dual) { 'develop' } else { 'main' }
    foreach ($r in $Config.routes) {
        $special = $r.name -cin 'release','hotfix'
        $start = if ($r.name -ceq 'hotfix') { 'main' } else { $normal }
        $primary = if ($special) { 'main' } else { $normal }
        if ($r.name -isnot [string] -or $r.name -cnotin 'task','release','hotfix' -or
            $r.action -isnot [string] -or $r.action -cne 'task' -or $r.source -isnot [string] -or
            $r.baseline -isnot [string] -or $r.baseline -cne $start -or
            $r.prTarget -isnot [string] -or $r.prTarget -cne $primary -or
            ($special -and ($r.followUpTargets -isnot [array] -or $r.followUpTargets.Count -ne 1 -or
                $r.followUpTargets[0] -isnot [string] -or $r.followUpTargets[0] -cne 'develop')) -or
            (-not $special -and $null -ne $r.followUpTargets) -or
            ($r.name -ceq 'hotfix' -and ($r.includeAffectedReleases -isnot [bool] -or -not $r.includeAffectedReleases)) -or
            ($r.name -cne 'hotfix' -and $null -ne $r.includeAffectedReleases)) {
            throw "Invalid model route '$($r.name)'"
        }
    }
}

function Test-CommitId($Value) {
    return $Value -is [string] -and $Value -cmatch '\A(?:[a-f0-9]{40}|[a-f0-9]{64})\z' -and $Value -notmatch '^0+$'
}

function Test-IssueNumber($Value) {
    return ($Value -is [int] -or $Value -is [long]) -and $Value -gt 0 -and $Value -le 9007199254740991
}

function Set-FlowSelection($Route, $Rule, $Record) {
    $name = $Route.branch
    $issue = $null
    $kind = $Rule.name
    if ($kind -ceq 'release') {
        if ($name -cnotmatch $releasePattern) { throw 'Invalid release branch' }
    } elseif ($kind) {
        if ($name -cnotmatch '\A(feature|fix|docs|chore|hotfix)/([1-9][0-9]*)-[a-z0-9]+(?:-[a-z0-9]+)*\z' -or
            (($Matches[1] -ceq 'hotfix') -ne ($kind -ceq 'hotfix'))) { throw 'Invalid task branch' }
        $issue = [long]$Matches[2]
        if (-not (Test-IssueNumber $issue)) { throw 'Invalid branch number' }
    }
    $targets = @()
    if ($kind) { $targets = @($Rule.prTarget) + @($Rule.followUpTargets | Where-Object { $_ }) }
    $startRef = "refs/heads/$($Route.baseline)"
    if ($null -ne $Record) {
        if (-not $kind -or $Record.branch -isnot [string] -or $Record.branch -cne $name -or
            $Record.origin -isnot [string] -or $Record.origin -cne $Route.origin -or
            -not (Test-IssueNumber $Record.issue) -or ($issue -and $issue -ne $Record.issue) -or
            -not (Test-CommitId $Record.baselineOid) -or $Record.baselineRef -isnot [string] -or
            $Record.baselineEvidence -isnot [string] -or -not $Record.baselineEvidence.Trim()) {
            throw 'Task identity, issue or pinned baseline is invalid'
        }
        $issue = $Record.issue
        if ($Record.PSObject.Properties['stabilization']) {
            $fix = $Record.stabilization
            if ($config.model -cne 'git-flow' -or $Record.model -isnot [string] -or $Record.model -cne 'git-flow' -or
                $kind -cne 'task' -or -not $name.StartsWith('fix/', [StringComparison]::Ordinal) -or
                $fix -isnot [pscustomobject] -or $fix.branch -isnot [string] -or $fix.branch -cnotmatch $releasePattern -or
                $fix.status -isnot [string] -or $fix.status -cne 'active' -or
                -not (Test-IssueNumber $fix.issue) -or $fix.issue -eq $issue -or
                $Record.scope -isnot [string] -or -not $Record.scope.Trim() -or
                $fix.scope -isnot [string] -or -not $fix.scope.Trim() -or
                $fix.evidence -isnot [string] -or -not $fix.evidence.Trim() -or
                -not (Test-CommitId $fix.tip) -or $fix.tip -cne $Record.baselineOid -or
                $Record.baselineRef -cne "refs/heads/$($fix.branch)") {
                throw 'Invalid stabilization assignment or release baseline'
            }
            $Route.route = 'stabilization'
            $Route.baseline = $Route.prTarget = $fix.branch
            $Route | Add-Member -NotePropertyName stabilization -NotePropertyValue $fix
            $targets = @($fix.branch)
            $startRef = $Record.baselineRef
        }
        if ($Record.baselineRef -cne $startRef) {
            if ($kind -cne 'hotfix' -or ($Record.baselineRef -cne $Record.baselineOid -and
                $Record.baselineRef -cnotmatch '\Arefs/tags/[a-zA-Z0-9]+(?:[._/-][a-zA-Z0-9]+)*\z')) {
                throw 'Only a hotfix can pin a published tag or commit'
            }
            $startRef = $Record.baselineRef
        }
        if ($kind -ceq 'hotfix') {
            if ($Record.releases -isnot [array] -or $Record.inventoryEvidence -isnot [string] -or
                -not $Record.inventoryEvidence.Trim()) { throw 'Missing release inventory' }
            $seen = @{}
            foreach ($item in $Record.releases) {
                if ($item.branch -isnot [string] -or $item.branch -cnotmatch $releasePattern -or
                    $seen.ContainsKey($item.branch) -or -not (Test-IssueNumber $item.issue) -or
                    $item.issue -eq $issue -or -not (Test-CommitId $item.oid) -or
                    $item.impact -isnot [string] -or $item.impact -cnotin 'affected','unaffected','inactive' -or
                    $item.evidence -isnot [string] -or -not $item.evidence.Trim()) { throw 'Invalid release inventory' }
                $seen[$item.branch] = $true
                if ($item.impact -ceq 'affected') { $targets += $item.branch }
            }
        } elseif ($null -ne $Record.releases) { throw 'Unexpected release inventory' }
    }
    $selected = if ($IntegrationTarget) { $IntegrationTarget } else { $Route.prTarget }
    if ($selected -and $selected -cnotin $targets) { throw "Invalid target '$selected' for '$name'" }
    $Route | Add-Member -NotePropertyMembers @{
        model=$config.model; policyHash=$policyHash; issue=$issue; baselineRef=$startRef
        baselineOid=$Record.baselineOid; targets=$targets; target=$selected
    }
}

# Compare the pinned start with actual objects. A branch may advance after
# creation. Never choose a new start when reopening an existing branch.
function Assert-FlowHistory([string]$Directory, $Route, [string]$BaseTip, [string]$SourceTip) {
    $pin = $Route.baselineOid
    $start = $Route.baselineRef
    if ($Route.route -ceq 'stabilization') {
        if ($BaseTip -cne $pin) { throw 'Stabilization release tip changed' }
        if ($SourceTip -and (Invoke-Git @('-C',$Directory,'rev-list','--merges','-1',"$pin..$SourceTip")).Lines.Count) {
            throw 'Stabilization requires an isolated fix without merged history'
        }
    }
    if ($start.StartsWith('refs/tags/')) {
        $tags = (Invoke-Git @('-C',$Directory,'ls-remote','--tags','--exit-code','origin',$start,"$start^{}")).Lines
        $peeled = @($tags | Where-Object { $_.EndsWith("$start^{}", [StringComparison]::Ordinal) })
        $tip = if ($peeled.Count) { $peeled[0] } else { $tags[0] }
        if (($tip -split '\t')[0] -cne $pin) { throw 'Published tag changed' }
    } else {
        if (-not $SourceTip -and $start.StartsWith('refs/heads/') -and $pin -cne $BaseTip) {
            throw 'New task baseline differs from fetched branch'
        }
        $null = Invoke-Git @('-C',$Directory,'merge-base','--is-ancestor',$pin,$BaseTip)
    }
    if ((Invoke-Git @('-C',$Directory,'cat-file','-t',$pin)).Lines[0] -cne 'commit') { throw 'Expected a commit baseline' }
    if ($SourceTip) { $null = Invoke-Git @('-C',$Directory,'merge-base','--is-ancestor',$pin,$SourceTip) }
}

function Get-FlowHeads([string]$Directory, $Route, $Record) {
    $refs = @("refs/heads/$($Route.branch)", "refs/heads/$($Route.baseline)", "refs/heads/$($Route.target)")
    if ($Route.route -ceq 'hotfix') { $refs += 'refs/heads/release/*' }
    $heads = [Collections.Generic.Dictionary[string,string]]::new([StringComparer]::Ordinal)
    foreach ($line in (Invoke-Git (@('-C',$Directory,'ls-remote','--heads','origin') + $refs)).Lines) {
        $id, $full = $line -split '\t',2
        if ($full -cmatch '^refs/heads/(.+)$') { $heads.Add($Matches[1], $id) }
    }
    if (-not $heads[$Route.target] -or -not $heads[$Route.baseline]) { throw 'Remote target or baseline is absent' }
    if ($Route.route -ceq 'hotfix') {
        $actual = @($heads.Keys | Where-Object { $_ -clike 'release/*' })
        if ($actual.Count -ne $Record.releases.Count) { throw 'Remote release inventory changed' }
        foreach ($item in $Record.releases) {
            if ($heads[$item.branch] -cne $item.oid) { throw 'Remote release inventory changed' }
        }
    }
    return $heads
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
    $resolved = [pscustomobject]@{
        origin = $Config.origin; branch = $Name; route = $rule.name
        action = if ($permanent) { 'existing' } else { 'task' }
        baseline = if ($permanent) { $Name } else { $rule.baseline }
        prTarget = $rule.prTarget; requireIssue = $Config.requireIssue
        oneMainPrPerIssue = $Config.oneMainPrPerIssue; childPrTarget = $Config.childPrTarget
    }
    if ($Config.model) { Set-FlowSelection $resolved $rule $taskRecord }
    return $resolved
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
    $policyHash = if ($Policy) { (Get-FileHash -LiteralPath $Policy -Algorithm SHA256).Hash.ToLowerInvariant() }
    $config = Read-BranchPolicy
    if ($Policy -and $policyHash -ne (Get-FileHash -LiteralPath $Policy -Algorithm SHA256).Hash) {
        throw 'Policy changed during read'
    }
    $taskRecord = $null
    if ($Task) {
        $taskRecord = Get-Content -Raw -LiteralPath $Task -Encoding UTF8 | ConvertFrom-Json
        if ($taskRecord -isnot [pscustomobject]) { throw 'Expected a task record' }
    }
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
        if ($route.model) {
            if (-not $taskRecord) { throw 'Explicit model candidates require -Task' }
            if ($taskRecord.PSObject.Properties['head'] -and
                (-not (Test-CommitId $taskRecord.head) -or $taskRecord.head -cne $head)) {
                throw 'Task head differs from current checkout'
            }
            $published = Get-FlowHeads $root $route $taskRecord
            if ($published[$source] -cne $head) { throw 'Source changed or not pushed' }
            Assert-FlowHistory $root $route $published[$route.baseline] $head
            if ($route.route -ceq 'stabilization' -and $head -ceq $route.baselineOid) { throw 'Empty stabilization candidate' }
            $route | Add-Member -NotePropertyName targetOid -NotePropertyValue $published[$route.target]
        } else {
            $published = (Invoke-Git @('-C', $root, 'ls-remote', '--refs', '--exit-code', 'origin', $ref)).Lines
            if ($published.Count -ne 1 -or $published[0] -cne "$head`t$ref") { throw "Push and verify '$ref' at '$head' before proposing the PR" }
        }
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
    if ($IntegrationTarget) { throw 'Select a target only for -ShowRoute or -PrWorktree' }
    if ($route.model -and $route.route -ceq 'hotfix' -and -not $taskRecord) { throw 'Hotfix requires a published baseline in -Task' }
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
    if ($needsFetch -or -not $target.Attached -or $taskRecord) {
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
        if ($taskRecord -and $route.baselineRef.StartsWith('refs/tags/')) {
            $fetch += $route.baselineRef
        }
        if ($route.route -ceq 'stabilization') {
            $fetch += "+$($route.baselineRef):refs/remotes/origin/$($route.baseline)"
        }
        $null = Invoke-Git $fetch
        if ($taskRecord) {
            $baseTip = (Invoke-Git @("--git-dir=$bare",'rev-parse',"refs/remotes/origin/$($route.baseline)^{commit}")).Lines[0]
            $sourceTip = if ($target.Local) {
                (Invoke-Git @("--git-dir=$bare",'rev-parse',"refs/heads/$Branch^{commit}")).Lines[0]
            } elseif ($taskRemote) { (Invoke-Git @("--git-dir=$bare",'rev-parse',"$taskRemote^{commit}")).Lines[0] }
            Assert-FlowHistory $bare $route $baseTip $sourceTip
            if ($route.route -ceq 'stabilization') { $fetched[$route.baseline] = $baseTip }
        }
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
            $initial = if ($taskRecord) { $route.baselineOid } else { $fetched[$route.baseline] }
            Add-Target $target $taskRemote $initial
        }
    }

    $head = (Invoke-Git @('-C', $target.Path, 'rev-parse', '--verify', 'HEAD^{commit}')).Lines[0]
    $upstream = Get-Upstream $Branch
    $status = (Invoke-Git @('-C', $target.Path, 'status', '--porcelain=v1', '--untracked-files=all')).Lines
    $report = [ordered]@{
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
    }
    if ($route.model) {
        $report.model = $route.model
        $report.targets = $route.targets
        $report.baselineRef = $route.baselineRef
        $report.baselineOid = if ($taskRecord) { $route.baselineOid } elseif (-not $target.Local -and -not $taskRemote) { $head }
    }
    $report | ConvertTo-Json -Compress
} catch {
    [Console]::Error.WriteLine($_.Exception.Message)
    exit 1
} finally {
    if ($ownsWorkspaceMutex) { $workspaceMutex.ReleaseMutex() }
    if ($workspaceMutex) { $workspaceMutex.Dispose() }
    [Console]::OutputEncoding = $savedEncoding
}
