# 🚀 Quick Reference - LDAP/AD Implementation

## Commands to Build & Run

```bash
# Build the server
pnpm --filter ./apps/server run build

# Build the client
pnpm --filter ./apps/client run build

# Start development servers
pnpm run dev

# Run server in production
pnpm --filter ./apps/server run start:prod

# Build everything
pnpm build
```

## LDAP Configuration Quick Reference

### **Microsoft Active Directory (AD)**
```
LDAP Server URL: ldaps://dc1.company.com:636
Bind DN: CN=Service,CN=Users,DC=company,DC=com
Bind Password: [service account password]
Base DN: CN=Users,DC=company,DC=com
User Search Filter: (&(objectClass=user)(sAMAccountName={{username}}))
```

### **OpenLDAP**
```
LDAP Server URL: ldap://ldap.example.com:389
Bind DN: cn=admin,dc=example,dc=com
Bind Password: [admin password]
Base DN: ou=users,dc=example,dc=com
User Search Filter: (uid={{username}})
```

### **Search Filters by Use Case**
```
By Email:
  (mail={{username}})

By Username:
  (uid={{username}})
  (sAMAccountName={{username}})

Multiple Attributes (OR):
  (|(uid={{username}})(mail={{username}}))

Active Directory Users Only:
  (&(objectClass=user)(sAMAccountName={{username}}))

By Distinguished Name:
  (cn={{username}})
```

## API Endpoints

### **SSO Provider Management**
```bash
# Create LDAP provider
POST /api/sso/create
Body: {
  "name": "Company LDAP",
  "type": "ldap"
}

# List all providers
GET /api/sso/list

# Get provider details
GET /api/sso/:id

# Update provider
PUT /api/sso/:id
Body: {
  "ldapUrl": "ldaps://...",
  "ldapBindDn": "CN=...",
  "ldapBindPassword": "...",
  "ldapBaseDn": "...",
  "ldapUserSearchFilter": "(...)",
  "isEnabled": true,
  "allowSignup": true
}

# Delete provider
DELETE /api/sso/:id

# Test connection
POST /api/sso/test-connection
Body: {
  "ldapUrl": "ldaps://...",
  "ldapBindDn": "CN=...",
  "ldapBindPassword": "..."
}
```

## File Locations

### **Backend LDAP Code**
```
apps/server/src/
├── core/
│   ├── auth/
│   │   ├── services/
│   │   │   ├── ldap-auth.service.ts       ← LDAP authentication
│   │   │   └── auth.service.ts             ← Modified for LDAP
│   │   └── auth.module.ts                  ← Modified
│   └── auth-provider/
│       ├── auth-provider.controller.ts     ← SSO endpoints
│       ├── auth-provider.service.ts        ← SSO logic
│       ├── auth-provider.module.ts         ← SSO module
│       ├── dto/
│       │   └── auth-provider.dto.ts        ← Validation
│       └── (database mapping)
└── database/
    └── repos/
        └── auth-provider/
            └── auth-provider.repo.ts       ← Database CRUD
```

### **Frontend SSO Code**
```
apps/client/src/
└── ee/
    └── security/
        ├── components/
        │   ├── sso-ldap-form.tsx           ← LDAP form UI
        │   ├── sso-saml-form.tsx           ← SAML form
        │   ├── sso-oidc-form.tsx           ← OIDC form
        │   ├── sso-google-form.tsx         ← Google form
        │   └── create-sso-provider.tsx     ← Create provider UI
        ├── services/
        │   └── security-service.ts         ← API calls
        └── queries/
            └── security-query.ts           ← React Query hooks
```

## Database Schema

### **auth_providers Table**
```sql
CREATE TABLE auth_providers (
  id UUID PRIMARY KEY,
  workspaceId UUID NOT NULL,
  type VARCHAR (20) NOT NULL,  -- 'ldap', 'ad', 'saml', 'oidc', 'google'
  name VARCHAR (255) NOT NULL,
  
  -- LDAP Configuration
  ldapUrl VARCHAR (500),
  ldapBindDn VARCHAR (500),
  ldapBindPassword VARCHAR (500),
  ldapBaseDn VARCHAR (500),
  ldapUserSearchFilter VARCHAR (500),
  ldapUserAttributes JSON,
  ldapTlsEnabled BOOLEAN,
  ldapTlsCaCert TEXT,
  ldapConfig JSON,
  
  -- General Settings
  isEnabled BOOLEAN DEFAULT false,
  allowSignup BOOLEAN DEFAULT false,
  groupSync BOOLEAN DEFAULT false,
  settings JSON,
  
  -- Audit
  creatorId UUID,
  createdAt TIMESTAMP,
  updatedAt TIMESTAMP,
  deletedAt TIMESTAMP
);
```

## Environment Variables (Optional)

```bash
# Not required, but recommended for security
LDAP_BIND_PASSWORD=xxx  # Instead of storing in provider config
LDAP_URL=ldaps://...    # Instead of storing in provider config
```

## Debugging

### **Enable Debug Logging**
```typescript
// In ldap-auth.service.ts
private readonly logger = new Logger(LdapAuthService.name);
// Logs will appear in server console
```

### **Check Server Logs**
```bash
# When running with: pnpm run dev
# Look for messages like:
# [NestFactory] Starting Nest application...
# Attempting LDAP/AD authentication for user: john@company.com
# User john@company.com not found in LDAP with filter: ...
# LDAP/AD authentication failed: ...
```

### **Test LDAP Connectivity**
```bash
# Using ldapsearch (Linux/Mac)
ldapsearch -H ldaps://dc.company.com:636 \
  -D "CN=Service,CN=Users,DC=company,DC=com" \
  -w "password" \
  -b "CN=Users,DC=company,DC=com" \
  "sAMAccountName=john"

# Using Python LDAP
python3 -c "
import ldap
conn = ldap.initialize('ldaps://dc.company.com:636')
conn.bind_s('CN=Service,CN=Users,DC=company,DC=com', 'password')
results = conn.search_s('CN=Users,DC=company,DC=com', ldap.SCOPE_SUBTREE, 'sAMAccountName=john')
print(results)
"
```

## Troubleshooting Commands

### **Check if LDAP Provider is Enabled**
```sql
SELECT id, name, type, isEnabled, ldapUrl 
FROM auth_providers 
WHERE type IN ('ldap', 'ad') 
  AND workspaceId = 'YOUR_WORKSPACE_ID';
```

### **Clear Old Providers (If Testing)**
```sql
DELETE FROM auth_providers 
WHERE type IN ('ldap', 'ad') 
  AND createdAt < NOW() - INTERVAL '1 day';
```

### **Check User Creation**
```sql
SELECT id, email, name, createdAt 
FROM users 
WHERE email = 'john@company.com' 
  AND workspaceId = 'YOUR_WORKSPACE_ID';
```

## Common Error Messages & Solutions

| Error | Cause | Solution |
|-------|-------|----------|
| "LDAP/AD configuration is incomplete" | Missing required field | Fill all required fields |
| "Connection refused" | LDAP server unreachable | Check URL, port, firewall |
| "Invalid bind credentials" | Wrong service account creds | Verify Bind DN and password |
| "User not found in LDAP" | Search filter doesn't match | Adjust filter or test with LDAP tool |
| "User does not exist and signup is disabled" | New user, signup off | Enable "Allow signup" or create user manually |
| "Password verification failed" | Wrong user password | Verify user password is correct |

## Performance Tips

- Use `ldaps://` (SSL/TLS) for faster, encrypted connections
- Keep Base DN specific (don't search entire directory)
- Use indexed attributes in search filter
- Test with LDAP tool before configuring in Docmost
- Monitor LDAP server response times in logs

## Security Reminders

🔒 **Always:**
- Use `ldaps://` with port 636 (encrypted)
- Create dedicated service account for Docmost
- Store passwords securely (not in plain text files)
- Restrict service account to read-only permissions
- Enable TLS certificate verification
- Use strong passwords for service accounts
- Audit LDAP server logs regularly

❌ **Never:**
- Use `ldap://` with port 389 (unencrypted) in production
- Use admin account for service account
- Share service account credentials
- Store passwords in version control
- Disable certificate verification in production

## Next Steps

1. ✅ **Configure LDAP provider** via Admin Settings
2. ✅ **Test with valid credentials**
3. ✅ **Verify user creation** (if enabled)
4. ✅ **Check server logs** for any issues
5. ✅ **Deploy to production**

## Useful Links

- 📖 LDAP_AD_SETUP_GUIDE.md - Detailed setup instructions
- 🔍 LDAP_TECHNICAL_DETAILS.md - Technical deep dive
- 📊 LDAP_IMPLEMENTATION_SUMMARY.md - Implementation overview
- 🏆 IMPLEMENTATION_COMPLETE.md - Project summary

---

**Ready to use LDAP/AD authentication? 🚀**
