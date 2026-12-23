# Expert Digital Financial Services (edfs.in)

A static website on GitHub Pages. Logins, data, documents and permission rules are in Supabase.

| File | Purpose |
| --- | --- |
| `index.html`, `app.js`, `logo.png` | Pages and design |
| `api.js` | Sends requests to Supabase |
| `config.js` | Supabase URL and publishable key |
| `supabase/schema.sql` | Tables, roles, access rules and document storage |

## Who sees what

| Login | Access |
| --- | --- |
| Admin | Everything: all cases, reports, website text, lenders, users |
| Employee: Relationship or Credit | Only cases assigned to them. No fees or costs |
| Employee: Accounts | Amounts on all cases. No customer names, phones or documents |
| Employee: Partner | Name and stage of clients they referred |
| Customer | Their own enquiries, replies, documents and profile |

## Set up

### 1. Supabase
Steps 1 to 3 are already done for the live site. Do not run the SQL file on it again.
1. Create a project. The Mumbai region is closest to Odisha.
2. Open **SQL Editor**, paste all of `supabase/schema.sql` and run it once.
3. Copy the project URL and the **publishable** key into `config.js`. Never use the secret or service_role key.
4. In **Authentication > URL Configuration**, set Site URL to `https://edfs.in/` and add `https://edfs.in/` to Redirect URLs.
5. In **Authentication**, keep **Confirm email** on and set the minimum password length to 10.

### 2. Email
Supabase's built-in email only reaches your own Supabase team. Customers need this step before they can register or reset a password.
1. In Hostinger, buy or activate an email plan for edfs.in and create a mailbox such as `no-reply@edfs.in`. The domain's DNS currently rejects all email, so its MX, SPF and DMARC records must be updated for this.
2. In Supabase, open **Authentication > Emails > SMTP Settings**. Use host `smtp.hostinger.com`, port `465`, the full mailbox address as username, and the mailbox password.

### 3. GitHub Pages
1. In the repository, open **Settings > Pages**. Choose **Deploy from a branch**, `main`, `/ (root)`.
2. Set the custom domain to `edfs.in`.

### 4. Hostinger DNS
Remove any existing A, AAAA or ALIAS record for `@` and any existing `www` record. Leave MX and TXT records alone. Then add:

| Type | Name | Value |
| --- | --- | --- |
| A | @ | 185.199.108.153 |
| A | @ | 185.199.109.153 |
| A | @ | 185.199.110.153 |
| A | @ | 185.199.111.153 |
| CNAME | www | expertdigfinindia-art.github.io |

When GitHub finishes its DNS check, tick **Enforce HTTPS**.

### 5. First administrator
Register on the website and confirm your email. Then run this in the Supabase SQL Editor:

```sql
select private.make_admin('your-email@example.com');
```

### 6. Employees
Each employee registers on the website. The admin then opens **Workspace > Users** and chooses their access. The same screen switches an account off.
