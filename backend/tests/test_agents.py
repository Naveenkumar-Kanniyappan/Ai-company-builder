from app.agents.manager import DepartmentManager

def test_manager_normalizes_unknown_department():
    item = DepartmentManager().assign({
        "department": "Unknown Team",
        "title": "Review requirements",
        "description": "Check the goal",
    })
    assert item.department == "Operations"
    assert item.status == "queued"

def test_manager_preserves_known_department():
    item = DepartmentManager().assign({
        "department": "Development",
        "title": "Build API",
        "description": "Implement endpoints",
    })
    assert item.department == "Development"
