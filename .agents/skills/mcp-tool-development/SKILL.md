---
name: mcp-tool-development
description: "Design, implement, test, and register Model Context Protocol (MCP) servers and tools. Use when creating custom MCP servers, connecting agent toolchains, or integrating external services into Antigravity."
---

# MCP Tool Development

This skill guides the design, development, debugging, and registration of Model Context Protocol (MCP) tools and servers for AI agents.

## When to Use
- Implementing custom MCP servers in TypeScript (using `@modelcontextprotocol/sdk`) or Python (`mcp`).
- Defining typed tool schemas (input schemas, validation, descriptions, return payloads).
- Adding resources, prompts, or tool execution handlers.
- Configuring MCP servers in Antigravity or Claude Desktop configurations.

## Architecture & Implementation Steps

### 1. Tool Design & Schema Specification
- Choose descriptive, verb-based names (e.g. `query_database`, `fetch_metrics`, `create_ticket`).
- Specify comprehensive JSON Schemas for arguments with required flags and parameter descriptions.
- Ensure tool descriptions clearly explain when and why an LLM agent should invoke the tool.

### 2. Implementation with TypeScript SDK
```typescript
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";

const server = new Server({
  name: "example-mcp-server",
  version: "1.0.0"
}, {
  capabilities: { tools: {} }
});

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "example_tool",
        description: "Executes an example operation",
        inputSchema: {
          type: "object",
          properties: {
            input: { type: "string", description: "Input parameter" }
          },
          required: ["input"]
        }
      }
    ]
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  if (request.params.name === "example_tool") {
    // Execute tool logic
    return {
      content: [{ type: "text", text: "Operation result" }]
    };
  }
  throw new Error(`Tool not found: ${request.params.name}`);
});

const transport = new StdioServerTransport();
await server.connect(transport);
```

### 3. Error Handling & Security
- Validate all incoming parameters with strict schemas (e.g. `zod`).
- Never let unhandled exceptions crash the MCP stdio stream. Return structured tool errors.
- Sanitize file paths, shell commands, and external queries.
- Restrict file access to authorized workspace roots.
