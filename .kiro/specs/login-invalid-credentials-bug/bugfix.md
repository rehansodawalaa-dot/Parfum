# Bugfix Requirements Document

## Introduction

On production (Hostinger backend + Vercel frontend), some users receive "Invalid email or password" even when entering correct credentials. The root causes are: (1) passwords with trailing whitespace appended by mobile autofill are not trimmed before `bcrypt.compare()`; (2) mixed-case emails are not normalized before the database query, which can miss a match depending on the MongoDB index configuration; and (3) the demo account banner in the login UI displays credentials that may not exist in the production database, misleading users into entering credentials that are guaranteed to fail. These issues collectively cause valid users to be locked out of their accounts on certain devices and browsers.

---

## Bug Analysis

### Current Behavior (Defect)

1.1 WHEN a user submits their password and the browser (e.g. mobile autofill) has appended trailing whitespace to it THEN the system returns "Invalid email or password" because the raw password (including whitespace) does not match the stored bcrypt hash

1.2 WHEN a user submits their email address in mixed case (e.g. "User@Example.COM") THEN the system returns "Invalid email or password" because `User.findOne({ email })` may not match the lowercase-stored email depending on MongoDB index collation

1.3 WHEN a user on the login page clicks the demo account credentials and submits them THEN the system returns "Invalid email or password" if those demo accounts do not exist in the production database, even though the UI presents them as valid credentials

### Expected Behavior (Correct)

2.1 WHEN a user submits their password with leading or trailing whitespace (e.g. from autofill) THEN the system SHALL trim the whitespace before comparing against the stored hash, allowing the login to succeed with the correct underlying password

2.2 WHEN a user submits their email in any combination of uppercase and lowercase characters THEN the system SHALL normalize the email to lowercase before querying the database, ensuring the correct user record is found

2.3 WHEN the application is running in a production environment THEN the system SHALL NOT display demo account credentials to users, preventing confusion caused by credentials that do not exist in the production database

### Unchanged Behavior (Regression Prevention)

3.1 WHEN a user submits a correctly typed password with no extraneous whitespace THEN the system SHALL CONTINUE TO authenticate the user successfully without any change in behavior

3.2 WHEN a user submits an already-lowercase email address THEN the system SHALL CONTINUE TO find their account and authenticate them as before

3.3 WHEN a user submits a genuinely wrong password THEN the system SHALL CONTINUE TO return "Invalid email or password" and deny access

3.4 WHEN a user submits an email that does not exist in the database THEN the system SHALL CONTINUE TO return "Invalid email or password" and deny access

3.5 WHEN the application is running in a development environment THEN the system SHALL CONTINUE TO display the demo account credentials banner as a convenience for local testing

3.6 WHEN the backend is unreachable (network error) THEN the system SHALL CONTINUE TO fall back to demo credentials for development purposes

---

## Bug Condition Pseudocode

**Bug Condition Function — password whitespace:**
```pascal
FUNCTION isBugCondition_PasswordWhitespace(X)
  INPUT: X of type LoginInput { email: string, password: string }
  OUTPUT: boolean

  RETURN X.password ≠ X.password.trim()
END FUNCTION
```

**Bug Condition Function — email case:**
```pascal
FUNCTION isBugCondition_EmailCase(X)
  INPUT: X of type LoginInput { email: string, password: string }
  OUTPUT: boolean

  RETURN X.email ≠ X.email.toLowerCase()
END FUNCTION
```

**Property: Fix Checking — password whitespace**
```pascal
FOR ALL X WHERE isBugCondition_PasswordWhitespace(X) AND X.password.trim() is correct DO
  result ← login'(X)
  ASSERT result.success = true AND result.token IS NOT NULL
END FOR
```

**Property: Fix Checking — email case**
```pascal
FOR ALL X WHERE isBugCondition_EmailCase(X) AND lowercase(X.email) exists in DB DO
  result ← login'(X)
  ASSERT result.success = true AND result.token IS NOT NULL
END FOR
```

**Property: Preservation Checking**
```pascal
FOR ALL X WHERE NOT isBugCondition_PasswordWhitespace(X)
              AND NOT isBugCondition_EmailCase(X) DO
  ASSERT login(X) = login'(X)
END FOR
```
