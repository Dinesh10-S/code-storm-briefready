# Expected behaviour — portfolio request

For a request describing a personal portfolio with a contact form that emails the owner:

- The contact form itself remains Confirmed if directly requested and supported by source evidence.
- The email delivery provider/handler can be a separate Missing decision.
- The recipient email address can be a separate Missing decision.
- The provider question must not also ask for the recipient address.
- The recipient question must not ask for the provider.
- Each question must map to its corresponding missing requirement.
- Generic target audience is not automatically added as mandatory Missing scope for a portfolio/personal marketing site.
- Content readiness for case studies remains a legitimate schedule-risk clarification when relevant.
- No framework, hosting provider, extra page, analytics, filters, dark mode, or other optional feature is to be added as confirmed scope unless the original request supports it.

This is deterministic post-processing behaviour covered by automated backend tests. A live Gemini run should still be repeated after applying the patch.
