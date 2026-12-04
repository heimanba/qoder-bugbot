# Security

Flag these in any changed file:

- Dynamic execution: `eval(`, `new Function(`, or `exec(`. Title the bug "Dangerous dynamic execution" and ask for a safe parser or an explicit justification with tests.
- SQL built by string concatenation or template literals that interpolate request input. Title the bug "SQL injection". Parameterized queries are the expected fix.
- Secrets, tokens, or passwords written as string literals. Title the bug "Hardcoded secret".
- Authorization checks that trust a client-supplied role, user id, or `isAdmin` flag without a server-side session. Title the bug "Client-controlled authorization".
