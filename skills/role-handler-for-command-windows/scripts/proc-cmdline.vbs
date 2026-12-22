'List processes: PID | parent PID | name | created | command line. No PowerShell needed.
'Usage: cscript //nologo proc-cmdline.vbs [pid | image name] ...   (no argument: all processes)
'Output uses the system code page. No match prints nothing and the exit code is still 0.
Set svc = GetObject("winmgmts:\\.\root\cimv2")
cond = ""
For Each a In WScript.Arguments
    If cond <> "" Then cond = cond & " OR "
    If IsNumeric(a) Then
        cond = cond & "ProcessId=" & CLng(a)
    Else
        cond = cond & "Name='" & Replace(a, "'", "") & "'"
    End If
Next
q = "SELECT ProcessId, ParentProcessId, Name, CreationDate, CommandLine FROM Win32_Process"
If cond <> "" Then q = q & " WHERE " & cond
For Each p In svc.ExecQuery(q)
    If IsNull(p.CommandLine) Then cl = "" Else cl = Replace(Replace(p.CommandLine, vbCr, " "), vbLf, " ")
    If IsNull(p.CreationDate) Then cd = "" Else cd = Left(p.CreationDate, 14)
    WScript.Echo p.ProcessId & " | " & p.ParentProcessId & " | " & p.Name & " | " & cd & " | " & cl
Next
