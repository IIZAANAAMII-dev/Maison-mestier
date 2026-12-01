# Keep the package and browser image on the same release.
# https://playwright.dev/docs/docker
FROM mcr.microsoft.com/playwright:v1.64.1-noble

WORKDIR /opt/atelier
RUN node -e "if (Number(process.versions.node.split('.')[0]) < 22) process.exit(1)" \
    && npm install --ignore-scripts --no-audit --no-fund --save-exact playwright@1.64.1 \
    && chmod -R a+rX /opt/atelier

COPY verify.mjs verify.test.mjs verify-contact.mjs verify-contact.test.mjs /opt/atelier/

ENV CI=true \
    NEXT_TELEMETRY_DISABLED=1 \
    HOME=/tmp \
    TMPDIR=/tmp \
    npm_config_cache=/tmp/npm-cache \
    PLAYWRIGHT_BROWSERS_PATH=/ms-playwright

WORKDIR /workspace
CMD ["node", "/opt/atelier/verify.mjs"]
