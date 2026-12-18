
import express from "express";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";

const app = express();
app.use(express.json());

app.get("/", (req, res) => {
  res.send("WhatsApp MCP Bridge is running");
});

app.post("/mcp", async (req, res) => {
  const secret = process.env.MCP_ACCESS_TOKEN;

  if (!secret || req.headers.authorization !== `Bearer ${secret}`) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const server = new McpServer({
    name: "whatsapp-mcp-bridge",
    version: "1.0.0"
  });

  server.registerTool(
    "send_whatsapp_message",
    {
      description: "Send a WhatsApp message",
      inputSchema: {
        to: z.string().regex(/^\+?[1-9]\d{7,14}$/),
        message: z.string().min(1).max(4096)
      }
    },
    async ({ to, message }) => {
      const token = process.env.WA_ACCESS_TOKEN;
      const phoneId = process.env.WA_PHONE_NUMBER_ID;
      const version = process.env.WA_GRAPH_VERSION;

      if (!token || !phoneId || !version) {
        return {
          isError: true,
          content: [{ type: "text", text: "WhatsApp API settings are missing." }]
        };
      }

      const response = await fetch(
        `https://graph.facebook.com/${version}/${phoneId}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            recipient_type: "individual",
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

  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined
  });

  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
});

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`WhatsApp MCP Bridge running on port ${port}`);
});
