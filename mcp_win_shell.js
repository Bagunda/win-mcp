const { Server } = require("@modelcontextprotocol/sdk/server/index.js");
const { StdioServerTransport } = require("@modelcontextprotocol/sdk/server/stdio.js");
const { CallToolRequestSchema, ListToolsRequestSchema } = require("@modelcontextprotocol/sdk/types.js");
const { exec } = require("child_process");
const { promisify } = require("util");

const execAsync = promisify(exec);

const server = new Server(
  { name: "minimal-win-shell", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "execute_powershell",
        description: "Executes a PowerShell command on the Windows host",
        inputSchema: {
          type: "object",
          properties: {
            command: {
              type: "string",
              description: "The PowerShell command or script to execute",
            },
          },
          required: ["command"],
        },
      },
    ],
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  if (request.params.name === "execute_powershell") {
    const { command } = request.params.arguments;
    try {
      // Use powershell.exe explicitly and bypass execution policy
      const { stdout, stderr } = await execAsync(`powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -Command "${command.replace(/"/g, '\\"')}"`, { maxBuffer: 1024 * 1024 * 10 }); // 10MB buffer
      
      return {
        content: [
          { type: "text", text: `STDOUT:\n${stdout}\nSTDERR:\n${stderr}` }
        ],
      };
    } catch (error) {
      return {
        content: [
          { type: "text", text: `ERROR:\n${error.message}\nSTDOUT:\n${error.stdout || ''}\nSTDERR:\n${error.stderr || ''}` }
        ],
        isError: true,
      };
    }
  }
  throw new Error("Tool not found");
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Minimal Windows Shell MCP Server running on stdio");
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
