import {MCPClient, MCPServer} from '@mastra/mcp';
import {createTool} from '@mastra/core/tools';
import {z} from 'zod';
import http from 'http';

let server: MCPServer | null = null;
let httpServer: http.Server | null = null;
const SERVER_PORT = 3000;

// Create a simple test tool for the MCP server
const testTool = createTool({
  id: 'test-tool',
  description: 'A simple test tool',
  inputSchema: z.object({
    message: z.string(),
  }),
  execute: async ({context}) => {
    return {result: `Received: ${context.message}`};
  },
});

async function startMCPServer(): Promise<void> {
  console.log('Starting MCP server with HTTP transport...');

  server = new MCPServer({
    name: 'test-server',
    version: '1.0.0',
    tools: {testTool},
  });

  // Create HTTP server
  httpServer = http.createServer(async (req, res) => {
    await server!.startHTTP({
      url: new URL(req.url || '', `http://localhost:${SERVER_PORT}`),
      httpPath: '/mcp',
      req,
      res,
    });
  });

  await new Promise<void>((resolve) => {
    httpServer!.listen(SERVER_PORT, () => {
      console.log(`MCP server started on port ${SERVER_PORT}\n`);
      resolve();
    });
  });
}

async function createMCPClients(count: number): Promise<MCPClient[]> {
  console.log(`Creating ${count} MCP client instances...`);

  const clients: MCPClient[] = [];

  for (let i = 0; i < count; i++) {
    const client = new MCPClient({
      id: `test-client-${i}`,
      servers: {
        testServer: {
          url: new URL(`http://localhost:${SERVER_PORT}/mcp`),
        },
      },
    });

    // Connection happens automatically when calling getTools() or getToolsets()
    // Force connection by calling getTools()
    await client.getTools();
    await client.disconnect();

    clients.push(client);
    console.log(`Created ${i + 1} clients...`);
  }

  console.log(`Total clients created: ${clients.length}`);
  return clients;
}

async function shutdown(): Promise<void> {
  if (server) {
    await server.close();
  }

  if (httpServer) {
    await new Promise<void>((resolve) => {
      httpServer!.close(() => resolve());
    });
  }
}

(async () => {
  await startMCPServer();
  await createMCPClients(11);
  await shutdown();
})();
