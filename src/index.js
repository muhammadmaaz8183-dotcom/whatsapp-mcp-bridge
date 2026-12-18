
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/") {
      return new Response("WhatsApp MCP Bridge is running!");
    }

    if (url.pathname !== "/mcp") {
      return new Response("Not found", { status: 404 });
    }

    if (request.headers.get("Authorization") !== `Bearer ${env.MCP_ACCESS_TOKEN}`) {
      return new Response("Unauthorized", { status: 401 });
    }

    const server = new McpServer({
      name: "whatsapp-mcp-bridge",
      version: "1.0.0"
    });

    server.registerTool(
      "send_whatsapp_message",
      {
        description: "Send a WhatsApp text message",
        inputSchema: {
          to: z.string(),
          message: z.string().min(1).max(4096)
        }
      },
      async ({ to, message }) => {
        const response = await fetch(
          `https://graph.facebook.com/${env.WA_GRAPH_VERSION}/${env.WA_PHONE_NUMBER_ID}/messages`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${env.WA_ACCESS_TOKEN}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              messaging_product: "whatsapp",
              to: to.replace("+", ""),
              type: "text",
              text: { body: message }
            })
          }
        );

        const result = await response.json();

        return {
          isError: !response.ok,
          content: [{
            type: "text",
            text: JSON.stringify(result)
          }]
        };
      }
    );

    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined
    });

    await server.connect(transport);
    return transport.handleRequest(request);
  }
};
