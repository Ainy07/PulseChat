import uuid
from locust import HttpUser, between, task


class PulseChatUser(HttpUser):
    """Locust load test user simulating PulseChat REST traffic."""

    wait_time = between(1, 3)

    def on_start(self) -> None:
        uid = str(uuid.uuid4())[:8]
        self.email = f"load_{uid}@example.com"
        self.password = "LoadTestPass123!"
        self.client.post(
            "/api/v1/auth/register",
            json={
                "username": f"load_{uid}",
                "email": self.email,
                "password": self.password,
                "full_name": "Load User",
            },
        )
        res = self.client.post(
            "/api/v1/auth/login",
            json={"email": self.email, "password": self.password},
        )
        if res.status_code == 200:
            token = res.json()["data"]["access_token"]
            self.headers = {"Authorization": f"Bearer {token}"}
        else:
            self.headers = {}

    @task(3)
    def list_conversations(self) -> None:
        self.client.get("/api/v1/conversations", headers=self.headers)

    @task(2)
    def list_notifications(self) -> None:
        self.client.get("/api/v1/notifications", headers=self.headers)

    @task(1)
    def health_check(self) -> None:
        self.client.get("/api/v1/health")
