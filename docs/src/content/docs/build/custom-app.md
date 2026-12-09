---
title: Custom App
description: Scaffold and build a standalone custom App for Kissflow
sidebar:
  order: 0
---

A custom App is a standalone custom UI that runs as its own app inside Kissflow — built with React, and imported straight into Kissflow. It talks to your Kissflow app through the [Kissflow SDK](/gettingstarted/).

## Creating a custom App

Scaffold a custom app project from scratch using npm:

```bash
npx @kissflow/create-app@latest
```

You will be prompted for a project name. Once it's scaffolded, install dependencies and start the dev server:

```bash
cd <your-project-name>
npm install
npm run dev
```

Once development is done, build and compress the project into a zip file:

```bash
npm run zip
```

You can then import this zip file directly into Kissflow as a custom app.

> You can also scaffold non-interactively (for example, in CI or from an AI agent) with `npx @kissflow/create-app@latest --name my-app --yes`.

:::note[Note]
Node.js 18.14.1 or above is required for this project.
:::
