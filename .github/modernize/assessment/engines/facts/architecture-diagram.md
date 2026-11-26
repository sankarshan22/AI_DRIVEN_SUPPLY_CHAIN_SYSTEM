# Architecture Diagram

This workspace combines a React pharmacy management interface with a FastAPI backend and SQLite database. The refill workflow is part of the backend; the FastMCP server and demand-forecasting application are separate tools that access the project database.

## Application Architecture

<!-- mermaid-checked: no \n, no em-dash/en-dash, no {} in labels, subgraphs are id["label"], arrows are -->|"label"|, all subgraphs closed by end, ids unique -->
```mermaid
flowchart TD
    subgraph Client["Client Layer"]
        Browser["Web browser"]
        React["React 18 SPA"]
        Axios["Axios API client"]
        MockSeed["Mock data initializer"]
        LocalStorage[("Browser local storage")]
    end
    subgraph ApiLayer["Application API - FastAPI"]
        Api["FastAPI application"]
        Routes["REST routers"]
        Security["Bearer token and role security"]
        RefillRoute["Refill jobs API"]
    end
    subgraph WorkflowLayer["Refill Workflow"]
        Runner["Background workflow runner"]
        Graph["LangGraph workflow"]
        DataAdapter["MCP data adapter"]
        Agents["Store and warehouse agents"]
        Groq["Groq LLM API"]
    end
    subgraph Persistence["Persistence Layer"]
        Db[("SQLite pharmacy database")]
        Seeds["Data setup scripts"]
    end
    subgraph SideTools["Standalone Project Tools"]
        McpServer["FastMCP tools server"]
        Forecast["Streamlit demand forecast"]
        Model["CatBoost forecast model"]
    end

    Browser -->|"loads"| React
    React -->|"requests"| Axios
    Axios -->|"REST JSON"| Api
    React -->|"initializes demo data"| MockSeed
    MockSeed -->|"stores sample records"| LocalStorage
    Api -->|"routes requests"| Routes
    Routes -->|"authenticates and authorizes"| Security
    Routes -->|"reads and writes"| Db
    Routes -->|"runs refill jobs"| RefillRoute
    RefillRoute -->|"queues"| Runner
    Runner -->|"executes"| Graph
    Graph -->|"fetches inventory and sales"| DataAdapter
    DataAdapter -->|"queries"| Db
    Graph -->|"requests decisions"| Agents
    Agents -->|"inference"| Groq
    Groq -->|"structured decisions"| Agents
    Graph -->|"saves job decisions"| Db
    Seeds -.->|"optional database setup"| Db
    McpServer -.->|"standalone tools query"| Db
    Forecast -.->|"reads sales and inventory"| Db
    Forecast -->|"loads"| Model
```

### Technology Stack Summary

| Layer | Technology | Version | Purpose |
|---|---|---|---|
| Frontend | React, React Router, Vite | React 18.3.1; Vite 8.3.8 | Role-based pharmacy user interface and client-side routes |
| Frontend API | Axios | 1.7.7 | Sends REST requests to the FastAPI service |
| Backend | Python, FastAPI, Uvicorn | FastAPI `>=0.115,<1.0`; Python version not specified | REST API, request handling, and background refill execution |
| Authentication | FastAPI security dependencies and signed bearer tokens | Project implementation | Authentication and manager, store, and warehouse role checks |
| Refill workflow | LangGraph, LangChain, Pydantic | Requirements use lower bounds; exact versions not pinned | Orchestrates refill jobs and validates agent decision data |
| AI integration | `langchain-groq`, Groq API | Model configured as `openai/gpt-oss-120b` | Produces store refill and warehouse fulfillment decisions |
| Persistence | SQLite | Python standard-library driver | Stores medicines, inventory, sales, users, refill jobs, and decisions |
| Standalone tools | FastMCP, Streamlit, CatBoost, pandas, Plotly | Requirements specify some versions; others unpinned | Separate MCP tools server and demand-forecasting UI |

### Data Storage & External Services

The active API and refill workflow use SQLite through the shared `db.py` connection helper. Its default database path resolves to `supply-chain code/pharmacy_inventory.db`; the workspace also contains another database at the workspace root, whose runtime role is not evident from the inspected code. The frontend initializes demo records in browser local storage, while API calls use Axios and default to `http://localhost:8000/api`. The refill agents call the configured Groq API. The FastMCP server and Streamlit forecasting tool are standalone entry points that access the project database; the FastAPI refill flow uses its own `refill_workflow/mcp_client.py` adapter, which queries SQLite directly rather than invoking the FastMCP server.

### Key Architectural Decisions

- The frontend and backend are separate applications communicating over REST; the API enforces bearer-token authentication and role-based access.
- Refill processing is queued as a FastAPI background task and orchestrated by LangGraph, with decisions from store and warehouse agents persisted in SQLite.
- The MCP server, forecast app, and data setup scripts are adjacent tools, not part of the FastAPI request path. The frontend also seeds demo data into local storage on startup.

## Component Relationships

<!-- mermaid-checked: no \n, no em-dash/en-dash, no {} in labels, subgraphs are id["label"], arrows are -->|"label"|, all subgraphs closed by end, ids unique -->
```mermaid
flowchart LR
    subgraph UiComponents["Frontend"]
        cApp["React routes and role pages"]
        cAuth["Auth context and route guards"]
        cServices["API service modules"]
        cAxios["Axios client"]
        cMock["Mock seed and local storage"]
        cLocalStorage[("Browser local storage")]
    end
    subgraph ApiComponents["Backend API"]
        cFastApi["FastAPI app and REST routers"]
        cAuthz["Token and role authorization"]
        cRefillApi["Refill jobs router"]
        cDbAccess["SQLite connection helper"]
    end
    subgraph WorkflowComponents["Refill Processing"]
        cRunner["Background task runner"]
        cGraph["LangGraph orchestration"]
        cMcpAdapter["SQLite MCP data adapter"]
        cStoreAgent["Store decision agent"]
        cWarehouseAgent["Warehouse decision agent"]
        cGroq["Groq LLM API"]
    end
    subgraph DataComponents["Data"]
        cSqlite[("SQLite pharmacy database")]
        cSeedScripts["Data and seed scripts"]
    end
    subgraph OtherComponents["Standalone Tools"]
        cMcpServer["FastMCP server and tools"]
        cForecast["Streamlit forecast app"]
        cCatBoost["CatBoost model"]
    end

    cApp -->|"uses"| cAuth
    cApp -->|"calls"| cServices
    cAuth -->|"login and session calls"| cServices
    cServices -->|"uses"| cAxios
    cAxios -->|"HTTP requests"| cFastApi
    cMock -->|"initializes demo records"| cLocalStorage
    cFastApi -->|"delegates access checks"| cAuthz
    cFastApi -->|"handles refill endpoints"| cRefillApi
    cFastApi -->|"queries and updates"| cDbAccess
    cRefillApi -->|"queues"| cRunner
    cRunner -->|"invokes"| cGraph
    cGraph -->|"gets job context"| cMcpAdapter
    cMcpAdapter -->|"queries"| cDbAccess
    cGraph -->|"requests store decision"| cStoreAgent
    cGraph -->|"requests warehouse decision"| cWarehouseAgent
    cStoreAgent -->|"inference"| cGroq
    cWarehouseAgent -->|"inference"| cGroq
    cGraph -->|"persists results"| cDbAccess
    cDbAccess -->|"reads and writes"| cSqlite
    cSeedScripts -.->|"optional data setup"| cSqlite
    cMcpServer -.->|"standalone access"| cSqlite
    cForecast -.->|"reads history and stock"| cSqlite
    cForecast -->|"predicts with"| cCatBoost
```

### Component Inventory

| Component | Layer | Type | Responsibility |
|---|---|---|---|
| React routes and role pages | Frontend | SPA presentation | Shows login, dashboards, sales, inventory, and refill experiences |
| Auth context and route guards | Frontend | State and access control | Maintains the user session and gates routes by role |
| API service modules and Axios client | Frontend | HTTP client | Calls the backend API, including refill job endpoints |
| Mock seed and local storage | Frontend | Demo data utility | Initializes browser-local sample data on application startup |
| FastAPI app and REST routers | Backend API | Application and controllers | Registers API routes and serves domain endpoints |
| Token and role authorization | Backend API | Security dependencies | Validates bearer tokens and enforces role and location scope |
| Refill jobs router | Backend API | REST controller | Lists, retries, and queues refill jobs |
| SQLite connection helper | Backend API | Data access | Provides database connections to API and workflow code |
| Background task runner | Workflow | Task launcher | Starts the refill workflow after an API request |
| LangGraph orchestration | Workflow | Workflow engine | Fetches jobs, coordinates agents, and records decisions |
| SQLite MCP data adapter | Workflow | Data adapter | Loads job, medicine, sales, and inventory context directly from SQLite |
| Store and warehouse agents | Workflow | AI decision components | Generate store replenishment and warehouse fulfillment decisions |
| Groq LLM API | External service | LLM provider | Supplies model inference to the refill agents |
| SQLite pharmacy database | Data | Relational database | Persists pharmacy and refill data |
| Data and seed scripts | Data | Setup utilities | Create or populate database data when run separately |
| FastMCP server and tools | Standalone tools | MCP server | Exposes separate inventory, demand, vendor, and sales tools |
| Streamlit forecast app and CatBoost model | Standalone tools | Forecasting UI and model | Forecasts demand from historical sales and current inventory |
