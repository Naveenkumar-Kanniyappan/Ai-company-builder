import pytest


def test_health_endpoint(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_departments_endpoint_returns_all_departments(client):
    response = client.get("/api/departments")
    assert response.status_code == 200
    assert {item["name"] for item in response.json()} == {
        "Research", "Development", "QA", "DevOps", "Marketing", "Operations"
    }


def test_create_and_read_task(client, monkeypatch):
    from app.main import ceo

    async def fake_create_plan(goal):
        return {
            "title": "Test mission",
            "items": [
                {
                    "department": "Development",
                    "title": "Build API",
                    "description": f"Implement: {goal}",
                }
            ],
        }

    monkeypatch.setattr(ceo, "create_plan", fake_create_plan)
    created = client.post("/api/tasks", json={"goal": "Build a test API"})
    assert created.status_code == 201
    task = created.json()
    assert task["title"] == "Test mission"
    assert task["status"] == "planned"
    assert task["plan"][0]["department"] == "Development"

    task_id = task["id"]
    assert client.get(f"/api/tasks/{task_id}").json()["id"] == task_id
    assert client.get("/api/tasks").json()[0]["id"] == task_id


def test_create_task_rejects_short_goal(client):
    response = client.post("/api/tasks", json={"goal": "short"})
    assert response.status_code == 422


def test_missing_task_returns_404(client):
    assert client.get("/api/tasks/9999").status_code == 404
    assert client.patch(
        "/api/tasks/9999/status", json={"status": "completed"}
    ).status_code == 404


def test_work_item_status_updates_task_status(client, monkeypatch):
    from app.main import ceo

    async def fake_create_plan(_goal):
        return {
            "title": "Status test",
            "items": [
                {
                    "department": "QA",
                    "title": "Run tests",
                    "description": "Validate the changes",
                }
            ],
        }

    monkeypatch.setattr(ceo, "create_plan", fake_create_plan)
    task = client.post("/api/tasks", json={"goal": "Test task lifecycle"}).json()

    updated = client.patch(
        f"/api/tasks/{task['id']}/work-items/0/status",
        json={"status": "completed"},
    )
    assert updated.status_code == 200
    assert updated.json()["plan"][0]["status"] == "completed"
    assert updated.json()["status"] == "completed"


def test_work_item_status_rejects_invalid_status(client, monkeypatch):
    from app.main import ceo

    async def fake_create_plan(_goal):
        return {
            "title": "Validation test",
            "items": [
                {"department": "QA", "title": "Validate", "description": "Check input"}
            ],
        }

    monkeypatch.setattr(ceo, "create_plan", fake_create_plan)
    task = client.post("/api/tasks", json={"goal": "Validate status input"}).json()
    response = client.patch(
        f"/api/tasks/{task['id']}/work-items/0/status",
        json={"status": "running"},
    )
    assert response.status_code == 422


def test_employee_crud_and_budget_validation(client):
    payload = {
        "name": "API Specialist",
        "role": "REST API developer",
        "department": "Development",
        "monthly_budget_usd": 25,
        "permissions": ["read", "plan", "code"],
    }
    created = client.post("/api/employees", json=payload)
    assert created.status_code == 201
    employee = created.json()
    employee_id = employee["id"]

    assert client.get("/api/employees?department=Development").json()[0]["id"] == employee_id
    updated = client.patch(f"/api/employees/{employee_id}", json={"active": False})
    assert updated.status_code == 200
    assert updated.json()["active"] is False

    assert client.delete(f"/api/employees/{employee_id}").status_code == 204
    assert client.patch(
        f"/api/employees/{employee_id}", json={"active": True}
    ).status_code == 404

    invalid = client.post(
        "/api/employees",
        json={**payload, "monthly_budget_usd": 501},
    )
    assert invalid.status_code == 422
