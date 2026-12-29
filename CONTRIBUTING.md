# Contributing to Web Vitals Auditor

Thank you for helping. Bug reports, small fixes and clearer texts are all welcome.

- **Found a problem?** Open an [issue](https://github.com/mohitkale/web-vitals-auditor/issues) with what you did, what you expected and what happened.
- **A larger change?** Open an issue first, so that nobody does work that does not fit.
- **A security problem?** Read [SECURITY.md](SECURITY.md) first.

## Run the tests

You need Node.js 22 or later.

```bash
node tests/validate.js  # the plugin files
node tests/run.js       # the hooks and examples
node tests/skills.js    # the skill format
```

No test needs a live website.

GitHub runs the checks again on every pull request.

## Rules

- Use small made-up pages and reports in tests, not saved copies of real sites.
- A claim about speed needs a measurement or a link to its source.
- Say in the pull request what you tested, and what you did not test.

By contributing, you agree that your work is published under the [MIT license](LICENSE).
