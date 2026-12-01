# Manual Test Checklist

For every test case linked to the task that the test plan classifies as **Manual — ***, add a row to `manual-test-checklist.md` in the artifact directory (create the file on the first task that needs it):

```markdown
# Manual Test Checklist — <Feature Name>

> These test cases require human verification and cannot be fully automated.
> Execute during QA sprint. Update Status column after each run.

| TC | Title | Category | Why Manual | Steps | Expected | Status | Tester | Date |
|----|-------|----------|-----------|-------|----------|--------|--------|------|
| TC-XXX | <title> | Visual/UX | Design fidelity requires human eye | 1. Navigate to ... 2. Verify ... | Layout matches Figma | ☐ Pass ☐ Fail ☐ Blocked | | |
| TC-YYY | <title> | External dependency | Requires real S3 outage | 1. Trigger ... 2. Observe ... | Graceful degradation | ☐ Pass ☐ Fail ☐ Blocked | | |
```

For **Semi-automated** test cases, write a test for the automatable part AND add a checklist row for the manual part.

