---
title: About
description: Scaffold and build reusable custom Components for Kissflow
sidebar:
  order: 10
---

Custom Components are reusable components — Page, Form, and Form field — embedded within Kissflow pages and forms. Each is built with plain HTML or a framework like React, and imported straight into Kissflow. They talk to your Kissflow app through the [Kissflow SDK](/gettingstarted/).

## Creating a custom Component

Scaffold a reusable custom component using npm:

```bash
npx @kissflow/create-component@latest
```

You will be prompted for a name and a component type. Pick the guide for the type you're building:

- [Page component](/build/custom-component/page/) — a custom UI you drop onto a Kissflow page.
- [Form component](/build/custom-component/form/) — a fully custom UI for a dataform, board, or process form, powered by the `useForm` hook.
- [Form field component](/build/custom-component/formfield/) — a custom field you can reuse across all forms in your app.

> You can also scaffold non-interactively, for example `npx @kissflow/create-component@latest --target page --framework React --name my-page --yes`.

:::note[Note]
Node.js 18.14.1 or above is required for these projects.
:::
