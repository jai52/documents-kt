# LDAP/AD Login Flow - Technical Details

## Complete Authentication Flow

### Sequence Diagram

```
User                    Browser              Docmost Server          LDAP Server
 │                        │                        │                      │
 ├─ Enter Email & Pass ──→ │                        │                      │
 │                        │─ POST /auth/login ────→ │                      │
 │                        │                        │                       │
 │                        │                        ├─ Check LDAP enabled? ─│
 │                        │                        │                       │
 │                        │                        ├─ Bind with service account
 │                        │                        ├──────────────────────→│
 │                        │                        │                    BIND OK
 │                        │                        │←──────────────────────┤
 │                        │                        │                       │
 │                        │                        ├─ Search for user (filter)
 │                        │                        ├──────────────────────→│
 │                        │                        │                  User Found
 │                        │                        │    DN=CN=John...
 │                        │                        │←──────────────────────┤
 │                        │                        │                       │
 │                        │                        ├─ Bind as user with password
 │                        │                        ├──────────────────────→│
 │                        │                        │                 BIND OK
 │                        │                        │←──────────────────────┤
 │                        │                        │                       │
 │                        │                        ├─ Create/Update user in DB
 │                        │                        │                       │
 │                        │                        ├─ Generate JWT token  │
 │                        │← JWT Token ────────────┤                      │
 │                        │                        │                      │
 │← Set Cookie ──────────┤                        │                      │
 │                        │                        │                      │
 ├─ Redirect to app ────→ │                        │                      │
 │                        │─ GET /dashboard ─────→│                      │
 │                        │                        │(Verify JWT)           │
 │← Dashboard HTML ──────┤←─────────────────────── │                      │
 │                        │                        │                      │
```

## Step-by-Step LDAP Binding Process

### 1. Service Account Binding (Docmost → LDAP)

```
Step 1: Connect to LDAP Server
┌──────────────────────────┐
│ ldaps://dc.company.com:636
│ timeout: 10 seconds
│ TLS: enabled
└──────────────────────────┘

Step 2: Bind with Service Account
┌──────────────────────────────────────────────┐
│ Bind DN: CN=DocmostService,CN=Users,DC=...  │
│ Password: [service account password]         │
│ Purpose: Get search permission               │
└──────────────────────────────────────────────┘

Step 3: Search for User
┌─────────────────────────────────────────────────────────────┐
│ Search Base: CN=Users,DC=company,DC=com                    │
│ Filter: (&(objectClass=user)(sAMAccountName=john))        │
│ Attributes Requested:                                       │
│   - mail (email)                                            │
│   - cn (common name)                                        │
│   - displayName (full name)                                 │
│   - sAMAccountName (username)                               │
└─────────────────────────────────────────────────────────────┘

Step 4: Process Search Results
┌────────────────────────────────────────────┐
│ User DN (Distinguished Name):              │
│ CN=John Doe,CN=Users,DC=company,DC=com    │
│                                            │
│ User Attributes:                           │
│ - email: john.doe@company.com              │
│ - displayName: John Doe                    │
│ - sAMAccountName: john                     │
└────────────────────────────────────────────┘
```

### 2. User Credential Verification (Docmost → LDAP)

```
Step 5: User Binding
┌──────────────────────────────────────────────────┐
│ Bind DN: CN=John Doe,CN=Users,DC=company,DC=com│
│ Password: [user entered password]               │
│                                                  │
│ If successful:                                  │
│   → User credentials are valid                  │
│   → Store user in Docmost database              │
│   → Generate JWT authentication token           │
│                                                  │
│ If failed:                                      │
│   → Try local password authentication           │
│   → Or return "Invalid credentials"             │
└──────────────────────────────────────────────────┘
```

### 3. Docmost Database Update

```
Step 6: Create or Update User in Docmost
┌─────────────────────────────────────────┐
│ User Details to Store:                  │
│                                         │
│ id: [generated uuid]                    │
│ email: john.doe@company.com             │
│ name: John Doe                          │
│ workspaceId: [workspace id]             │
│ password: [empty - LDAP authenticated]  │
│ lastLoginAt: [current timestamp]        │
│ deletedAt: null (active user)           │
│                                         │
│ If user doesn't exist & "Allow Signup" │
│   → Create new user record              │
│ If user exists                          │
│   → Update lastLoginAt timestamp        │
└─────────────────────────────────────────┘
```

## LDAP Search Filter Patterns

### Pattern Matching

```
User Input: john@company.com
                 ↓
Replace {{username}} placeholder
                 ↓
Final Filter Sent to LDAP:
┌────────────────────────────────────────────────────────┐
│ Original:  (mail={{username}})                         │
│ Result:    (mail=john@company.com)                     │
│                                                        │
│ Original:  (&(objectClass=user)(sAMAccountName={{username}}))
│ Result:    (&(objectClass=user)(sAMAccountName=john@company.com))
│                                                        │
│ Original:  (|(uid={{username}})(cn={{username}}))     │
│ Result:    (|(uid=john@company.com)(cn=john@company.com))
└────────────────────────────────────────────────────────┘
```

### Common Filter Examples

```
Active Directory (AD):
  - (sAMAccountName={{username}})
    → Searches by Windows username (shortest, recommended)
  
  - (userPrincipalName={{username}})
    → Searches by user@domain.com format
  
  - (mail={{username}})
    → Searches by email address
  
  - (&(objectClass=user)(sAMAccountName={{username}}))
    → Searches for user objects only

OpenLDAP:
  - (uid={{username}})
    → Searches by user ID
  
  - (mail={{username}})
    → Searches by email
  
  - (cn={{username}})
    → Searches by common name

Multiple Attributes (OR):
  - (|(uid={{username}})(mail={{username}}))
    → Search by user ID OR email
```

## Special Character Escaping

LDAP filters require escaping special characters:

```
Character Escaping in Search Filter
┌────────────┬───────────┬────────────────┐
│ Character  │ Hex Code  │ Escaped        │
├────────────┼───────────┼────────────────┤
│ *          │ 2A        │ \2a            │
│ (          │ 28        │ \28            │
│ )          │ 29        │ \29            │
│ \          │ 5C        │ \5c            │
│ NUL        │ 00        │ \00            │
└────────────┴───────────┴────────────────┘

Example:
  Input:   john(admin)@company.com
  Escaped: john\28admin\29@company.com
  Filter:  (mail=john\28admin\29@company.com)
```

## Error Handling

### Authentication Failures

```
┌─────────────────────────────┐
│ Login Attempt               │
└────────────┬────────────────┘
             │
    ┌────────┴────────┐
    ↓                 ↓
[LDAP Enabled]   [LDAP Disabled]
    │                 │
    ↓                 ↓
[Try LDAP]       [Try Local]
    │                 │
    ├─→ LDAP Error?   │
    │    │            │
    │    ├─→ Config   ├─→ Local Auth
    │    │   incomplete    │
    │    │    ↓           │
    │    │   [400 Error]   │
    │    │                │
    │    ├─→ Connection   │
    │    │   failed       │
    │    │    ↓           │
    │    │  [Fallback     │
    │    │   to Local]    │
    │    │                │
    │    ├─→ User not     │
    │    │   found        │
    │    │    ↓           │
    │    │  [Check        │
    │    │   "Allow       │
    │    │   Signup"]     │
    │    │    ↓           │
    │    │  [Create user  ├─ Success: Generate JWT
    │    │   or deny]     │
    │    │                │
    │    └─→ Wrong        │
    │        password     │
    │         ↓           │
    │     [Fallback       │
    │      to Local]      │
    │         │           │
    ↓         ↓           ↓
[Success] [Try Local] [Fail]
            │
   ┌────────┴─────────┐
   ↓                  ↓
[Local Match]    [No Match]
    │                │
    ↓                ↓
[Success]      [401 Error]
```

## Configuration Validation

### Pre-requisites for LDAP Authentication

```
✓ Required Fields Filled
  ├─ LDAP Server URL (not empty)
  ├─ Bind DN (not empty)
  ├─ Bind Password (not empty)
  ├─ Base DN (can be empty for root search)
  └─ User Search Filter (optional, has defaults)

✓ Network Connectivity
  ├─ LDAP server is reachable
  ├─ Port is open (389 for LDAP, 636 for LDAPS)
  └─ Firewall allows connection

✓ Service Account Permissions
  ├─ Bind DN can connect to server
  ├─ Bind password is correct
  └─ Account has search permission on Base DN

✓ User Directory Structure
  ├─ Base DN path exists
  ├─ User entries exist under Base DN
  ├─ User attributes are populated
  └─ Search filter matches actual user entries
```

## Troubleshooting Decision Tree

```
                    Login Fails?
                        │
        ┌───────────────┼───────────────┐
        ↓               ↓               ↓
    [LDAP]        [Local]      [Both Fail]
      │               │              │
      ↓               ↓              ↓
  [Error?]       [No Match]    [User Disabled?]
    │                │              │
    ├─ 400 Config   ├─ Local user  ├─ YES: Activate user
    │  incomplete     exists?       │
    │   → Fill form  │             ├─ NO: Proceed
    │                │
    ├─ Connection  ├─ NO: Create
    │  refused      user & retry
    │   → Check URL
    │   → Check port  └─ YES: Try
    │   → Check      password
    │     firewall       again
    │
    ├─ Connection
    │  timeout
    │   → Server down?
    │   → Check TLS
    │
    ├─ Bind failed
    │   → Check service
    │   → account creds
    │
    ├─ User not found
    │   → Check filter
    │   → Test with LDAP
    │   → tool
    │
    └─ Wrong password
        → Check password
        → Try with local
        → user to confirm
```

## Performance Considerations

```
LDAP Operation Timings
┌─────────────────────────────────────┐
│ Operation              │ Typical Time│
├────────────────────────┼─────────────┤
│ Connect to LDAP        │ 100-500ms   │
│ Bind with service acct │ 100-300ms   │
│ Search for user        │ 50-200ms    │
│ Bind as user           │ 100-300ms   │
│ Unbind                 │ 10-50ms     │
├────────────────────────┼─────────────┤
│ TOTAL per login        │ ~360-1400ms │
└────────────────────────┴─────────────┘

Tips to Improve Performance:
- Use LDAPS (SSL) for faster auth
- Reduce Base DN scope (more specific)
- Use indexed attributes in filter
- Keep LDAP server close (network latency)
- Add caching for user attributes (future)
```

---

This technical documentation should help you understand exactly how LDAP/AD authentication works in Docmost!
