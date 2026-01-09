# LDAP/AD Authentication Setup Guide

## Overview

Your Docmost instance now supports **LDAP/Active Directory (AD) authentication** in the open-source edition. Users can now log in using their LDAP/AD credentials instead of email/password.

## How It Works

### 1. **Configuration (Admin)**
   - Go to **Admin Settings → Security & SSO**
   - Click **"Create SSO"** → **"LDAP / Active Directory"**
   - Fill in your LDAP/AD server details:
     - **Display name**: e.g., "Company LDAP"
     - **LDAP Server URL**: `ldap://ldap.example.com:389` or `ldaps://ldap.example.com:636`
     - **Bind DN**: Service account for searching, e.g., `cn=admin,dc=example,dc=com`
     - **Bind Password**: Service account password
     - **Base DN**: Where to search for users, e.g., `ou=users,dc=example,dc=com`
     - **User Search Filter**: How to find users, e.g., `(mail={{username}})` or `(uid={{username}})`
   - Toggle **"Enabled"** to activate
   - Optional: Enable **"Allow signup"** to auto-create new users on first login
   - Click **"Save"**

### 2. **User Login**
   Users now have **two authentication options**:
   
   **Option A: LDAP/AD Credentials**
   - User enters their **LDAP username/email** and **password**
   - Docmost authenticates against the LDAP/AD server
   - If successful, user is logged in
   - If user doesn't exist in Docmost:
     - If "Allow signup" is enabled → New user account is created automatically
     - If "Allow signup" is disabled → Login fails with "User does not exist"

   **Option B: Docmost Local Account** (Fallback)
   - If LDAP authentication fails, Docmost tries local password authentication
   - Allows admin accounts and non-LDAP users to still log in

### 3. **Authentication Flow** (Behind the Scenes)

```
User enters email/password
        ↓
Check if LDAP is enabled for workspace
        ↓
        YES → Connect to LDAP server with service account
             ↓
             Search for user using search filter
             ↓
             Found? → Try to bind as user with provided password
                     ↓
                     Password correct? → YES: Create/update user in Docmost → Generate JWT
                     ↓
                     NO: Return to local auth fallback
             ↓
             Not found? → Return to local auth fallback
        ↓
        NO → Use local email/password authentication
             ↓
             Match found? → YES: Generate JWT
             ↓
             NO: Return "Invalid credentials"
```

## LDAP Configuration Examples

### **Microsoft Active Directory (AD)**

```
LDAP Server URL: ldaps://dc1.company.com:636
Bind DN: CN=Service Account,CN=Users,DC=company,DC=com
Bind Password: [Service Account Password]
Base DN: CN=Users,DC=company,DC=com
User Search Filter: (&(objectClass=user)(sAMAccountName={{username}}))
```

### **OpenLDAP**

```
LDAP Server URL: ldap://ldap.example.com:389
Bind DN: cn=admin,dc=example,dc=com
Bind Password: [Admin Password]
Base DN: ou=users,dc=example,dc=com
User Search Filter: (uid={{username}})
```

### **LDAP with Email**

```
User Search Filter: (mail={{username}})
```

This allows users to log in with their email address instead of username.

## User Search Filter Placeholders

- `{{username}}` - Replaced with user's login input (email or username)

## Advanced Options

### **TLS/SSL Configuration**
- Enable **"Enable TLS/SSL"** for encrypted connections
- Paste your **CA Certificate** if using self-signed certificates

### **Group Synchronization** (Future Feature)
- When enabled, user's LDAP group memberships will be synced to Docmost groups
- Currently a placeholder for future implementation

### **Allow Signup**
- **Enabled**: New users from LDAP are automatically created on first login
- **Disabled**: Only existing Docmost users can log in with LDAP

## Testing Your Configuration

### Step 1: Enable LDAP and Save Configuration
From the SSO settings page, verify the configuration is saved successfully.

### Step 2: Test in Login Page
1. Go to your Docmost login page
2. You should see the normal login form
3. Enter an LDAP user's email/username and password
4. Click "Login"

### Step 3: Expected Behavior
- ✅ Login succeeds → User is authenticated and logged in
- ❌ Login fails → Check the error message:
  - "Invalid LDAP/AD credentials" → Check bind DN, bind password, LDAP URL
  - "User does not exist and signup is disabled" → Enable "Allow signup" or create user manually
  - "User account is disabled" → User exists in Docmost but is disabled

## Troubleshooting

### "LDAP/AD configuration is incomplete"
- Verify all required fields are filled:
  - LDAP Server URL
  - Bind DN
  - Bind Password
  - Base DN

### "User not found in LDAP with filter: ..."
- Your search filter doesn't match the user entry
- Try different attributes: `uid`, `sAMAccountName`, `mail`, `cn`
- Test with LDAP browser tool to find correct attributes

### "Connection refused" or "Timeout"
- Check LDAP server URL and port
- Verify firewall allows connection
- Check if TLS is needed (try `ldaps://` instead of `ldap://`)

### "Invalid bind credentials"
- Verify Bind DN and Bind Password are correct
- Ensure service account has search permissions

### User logs in but name/email is empty
- Adjust User Search Filter to extract proper attributes
- Common attributes:
  - `displayName` (AD)
  - `cn` (Common Name)
  - `mail` (Email)
  - `uid` (User ID)

## Security Notes

🔒 **Best Practices:**
1. Use **`ldaps://`** (LDAP over SSL) when possible (port 636)
2. Create a **dedicated service account** for Docmost (don't use admin account)
3. Grant the service account **read-only permissions** on user directory
4. Store **Bind Password** securely (consider using environment variables)
5. Enable **TLS verification** unless using self-signed certificates

## Features

✅ **Implemented:**
- LDAP/AD user authentication
- Automatic user creation on first login (if enabled)
- Fallback to local authentication
- TLS/SSL support
- Custom search filters

🔄 **Coming Soon:**
- LDAP group synchronization
- LDAP user attribute mapping
- Multiple LDAP servers

---

**Questions?** Check the logs in your Docmost server terminal for detailed error messages.
