# @grammyjs/create-tgcloud

Scaffolds a TypeScript + grammY bot for the [Telegram Serverless](https://core.telegram.org/bots/serverless) platform:

```sh
npm create @grammyjs/tgcloud my_bot
```

It installs `@tgcloud/cli`, [`@grammyjs/tgcloud`](https://github.com/grammyjs/tgcloud), TypeScript and grammY, and runs `tgcloud-grammy init`, which creates the official tgcloud project and adds a starter bot in `src/`. It asks whether to add a GitHub Actions workflow that deploys on every push to `main` (`-- --github-actions` without a terminal), makes an initial git commit (`-- --no-git` skips it) and offers `tgcloud login`.

See [the main package](https://github.com/grammyjs/tgcloud#readme) for usage.
