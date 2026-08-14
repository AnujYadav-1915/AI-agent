# AI Agent Workflow Builder

A full-stack workflow automation platform for chaining AI agent steps, built with **Nhost + Hasura + PostgreSQL + GraphQL + Next.js**.

## Overview

This application allows users inside an organization to create, trigger, and monitor multi-step workflows containing AI calls, external HTTP endpoints, database operations, notifications, conditional branches, and approval gates.

## Key Features

- **Multi-Tenant Organization Scoping**: Airtight separation between organizations and members.
- **Two-Layer Permission System**: Hasura Row-Level Security (RLS) for org scoping + mid-execution step action gating.
- **Resilient AI Execution Engine**: Sequential step execution with retries, conditional routing, and approval pause state.
- **Real-Time Step Subscriptions**: GraphQL WebSocket subscriptions streaming live execution progress.

## Tech Stack

- **PostgreSQL & Hasura GraphQL Engine**
- **Nhost Backend** (Auth, Functions, Storage)
- **Next.js 14** (App Router, Tailwind CSS, TypeScript)
- **Gemini / Groq LLM API**
