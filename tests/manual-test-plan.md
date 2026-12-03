# Manual smoke test plan

1. Run `npm install`.
2. Run `npm run typecheck`.
3. Run `npm test` and `npm run build`.
4. Start from a Magento project root using `MAGENTO_PROJECT_ROOT`.
5. Connect with Cursor and verify the five tools and the `magento_code_review` prompt are listed.
6. Run project detection and custom module discovery.
7. Review a small PHP file containing a harmless `var_dump` statement in a disposable test workspace.
8. Verify `../` paths outside the configured root are rejected.
9. Verify `app/etc/env.php` contents are never returned.
10. Run the `magento_code_review` prompt and verify the final answer has the four sections: Review Findings, Overall Assessment, Roadmap Recommendations, Next Steps.
