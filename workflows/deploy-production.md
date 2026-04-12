# Workflow: Deploy to Production

Deploy CEO Scorecard to Cloudflare production.

## Objective

Deploy Worker + Frontend to production with proper verification.

## Steps

1. **Pre-deployment checks**
   - [ ] All tests pass locally
   - [ ] KV data seeded
   - [ ] JWT_SECRET set (not default)

2. **Deploy Worker**
   ```bash
   cd worker && wrangler deploy
   ```

3. **Deploy Frontend**
   ```bash
   wrangler pages deploy src --project-name=ceo-scorecard
   ```

4. **Verify production**
   - [ ] Login works
   - [ ] Dashboard loads
   - [ ] Save/load data works
   - [ ] CORS properly configured

5. **Post-deployment**
   - Update deployment date in log
   - Notify team of new URL

## Rollback

If issues found:
```bash
wrangler rollback [version-id]
```
