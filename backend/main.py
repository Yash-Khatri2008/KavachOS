import asyncio
import random
from typing import List
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI(title="KavachOS Engine")

# Allow your Next.js frontend (localhost:3000) to talk to FastAPI
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Grid State ---
ZONES = ["Zone A: Industrial SEZ", "Zone B: Municipal North", "Zone C: District Water & Hospital"]

grid_state = {
    "mode": "CRISIS",  # "CRISIS" (auto-isolate) or "PEACETIME" (manual approval)
    "losses_prevented": 12500,
    "active_alert": None,
    "nodes": [
        {
            "id": f"SUB-{i:02d}",
            "name": f"Substation {i:02d}",
            "zone": ZONES[(i - 1) % 3],
            "voltage": 11.0,
            "load": random.randint(55, 78),
            "status": "HEALTHY",  # HEALTHY | CYBER_TAMPER | OVERLOAD_CUTOFF | ISOLATED
            "threat_type": None,
        }
        for i in range(1, 13)
    ],
}


# --- WebSocket Connection Manager ---
class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def broadcast(self, message: dict):
        for connection in list(self.active_connections):
            try:
                await connection.send_json(message)
            except Exception:
                self.disconnect(connection)


manager = ConnectionManager()


# --- Background Simulation Loop (Runs Every 1 Second) ---
async def telemetry_loop():
    while True:
        await asyncio.sleep(1.0)
        nodes = grid_state["nodes"]

        for node in nodes:
            if node["status"] == "HEALTHY":
                node["voltage"] = round(11.0 + random.uniform(-0.15, 0.15), 2)
                node["load"] = max(40, min(88, node["load"] + random.randint(-2, 2)))

            elif node["status"] == "CYBER_TAMPER":
                if grid_state["mode"] == "CRISIS":
                    node["status"] = "ISOLATED"
                    node["voltage"] = 0.0
                    node["load"] = 0
                    grid_state["losses_prevented"] += 45000
                    grid_state["active_alert"] = (
                        f"AUTO-ISOLATED {node['id']}: Blocked lateral Modbus spoofing & rerouted backup feeder."
                    )
                else:
                    for target in nodes:
                        if target["status"] == "HEALTHY":
                            target["status"] = "CYBER_TAMPER"
                            target["threat_type"] = "Rogue Breaker Command (Lateral Spread)"
                            break

        payload = {
            **grid_state,
            "total_nodes": len(nodes),
            "mrr": len(nodes) * 49,  # $49/substation/month
        }
        await manager.broadcast(payload)


@app.on_event("startup")
async def startup_event():
    asyncio.create_task(telemetry_loop())


# --- WebSocket Endpoint ---
@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket)


# --- Control Endpoints for Frontend Buttons ---
from typing import Optional
from fastapi import HTTPException


class ModeRequest(BaseModel):
    mode: str  # "CRISIS" or "PEACETIME"


class NodeRequest(BaseModel):
    node_id: Optional[str] = None  # e.g., "SUB-04"


def _find_node(node_id: Optional[str], fallback_index: int = 0):
    nodes = grid_state["nodes"]
    if node_id:
        for node in nodes:
            if node["id"] == node_id.upper():
                return node
        raise HTTPException(status_code=404, detail=f"Substation {node_id} not found")
    # Fallback to first healthy node, or the default index
    for node in nodes:
        if node["status"] == "HEALTHY":
            return node
    return nodes[fallback_index]


@app.post("/api/mode")
def set_mode(req: ModeRequest):
    grid_state["mode"] = req.mode.upper()
    return {"mode": grid_state["mode"]}


@app.post("/api/simulate-attack")
def simulate_attack(req: Optional[NodeRequest] = None):
    target = _find_node(req.node_id if req else None, fallback_index=0)
    target["status"] = "CYBER_TAMPER"
    target["threat_type"] = "Spoofed DNP3/Modbus Trip Packet"
    grid_state["active_alert"] = f"CRITICAL: Rogue command injected at {target['id']}!"
    return {"status": "attack_triggered", "target": target["id"]}


@app.post("/api/simulate-cutoff")
def simulate_cutoff(req: Optional[NodeRequest] = None):
    target = _find_node(req.node_id if req else None, fallback_index=1)
    target["status"] = "OVERLOAD_CUTOFF"
    target["load"] = 104
    target["voltage"] = 8.9
    target["threat_type"] = "Physical Transformer Overload (>100%)"
    grid_state["active_alert"] = f"WARNING: Physical overload cutoff at {target['id']} — rerouting load."
    return {"status": "cutoff_triggered", "target": target["id"]}


@app.post("/api/isolate-node")
def isolate_single_node(req: NodeRequest):
    target = _find_node(req.node_id)
    target["status"] = "ISOLATED"
    target["voltage"] = 0.0
    target["load"] = 0
    grid_state["losses_prevented"] += 45000
    grid_state["active_alert"] = f"ISOLATED {target['id']}: Quarantined node from SCADA bus & rerouted load."
    return {"status": "isolated", "target": target["id"]}


@app.post("/api/reset-node")
def reset_single_node(req: NodeRequest):
    target = _find_node(req.node_id)
    target["status"] = "HEALTHY"
    target["voltage"] = 11.0
    target["load"] = random.randint(55, 75)
    target["threat_type"] = None
    grid_state["active_alert"] = f"RESTORED {target['id']}: Node verified clean, TLS tunnel active, back online."
    return {"status": "restored", "target": target["id"]}


@app.post("/api/contain")
def manual_contain():
    contained = 0
    for node in grid_state["nodes"]:
        if node["status"] in ("CYBER_TAMPER", "OVERLOAD_CUTOFF"):
            node["status"] = "ISOLATED"
            node["voltage"] = 0.0
            node["load"] = 0
            contained += 1
    if contained > 0:
        grid_state["losses_prevented"] += contained * 45000
        grid_state["active_alert"] = f"CONTAINED: Isolated {contained} compromised node(s). Grid stabilized."
    return {"contained": contained}


@app.post("/api/scale-town")
def scale_town():
    current_count = len(grid_state["nodes"])
    for i in range(current_count + 1, current_count + 13):
        grid_state["nodes"].append(
            {
                "id": f"SUB-{i:02d}",
                "name": f"Substation {i:02d}",
                "zone": ZONES[(i - 1) % 3],
                "voltage": 11.0,
                "load": random.randint(55, 75),
                "status": "HEALTHY",
                "threat_type": None,
            }
        )
    grid_state["active_alert"] = f"SCALED: Provisioned +12 substations with zero-touch TLS & firewall policies."
    return {"total_nodes": len(grid_state["nodes"])}


@app.post("/api/reset")
def reset_grid():
    grid_state["active_alert"] = None
    for node in grid_state["nodes"]:
        node["status"] = "HEALTHY"
        node["voltage"] = 11.0
        node["load"] = random.randint(55, 75)
        node["threat_type"] = None
    return {"status": "reset"}