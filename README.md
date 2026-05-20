## Architecture

```mermaid
graph LR
  Client(["Client"])

  subgraph Gateway["API Gateway"]
    Kong["Kong\n:8000"]
  end

  subgraph Infra["Infrastructure"]
    PG[("PostgreSQL\n:5432")]
    Kafka["Kafka\n:9092"]
  end

  subgraph Frontend["Frontend"]
    Nuxt["Nuxt\n:8089"]
  end

  subgraph Services["Services"]
    AuthSvc["auth-service\nHTTP :9001 | Kafka :9092"]
    AlertSvc["alert-service\nHTTP :9002 | Kafka :9092"]
    GoalSvc["goal-service\nHTTP :9002 | Kafka :9092"]
  end

  subgraph Workers["Async Workers"]
    AuthWorker["auth-worker\nKafka :9092"]
    AlertWorker["alert-worker\nKafka :9092"]
    GoalWorker["goal-worker\nKafka :9092"]
  end

  Client --> Kong
  Kong -->|"HTTP"| Nuxt
  Kong -->|"HTTP"| AuthSvc
  Kong -->|"HTTP"| AlertSvc
  Kong -->|"HTTP"| GoalSvc

  AlertSvc -->|"kafka service-requests"| Kafka
  Kafka -->|"kafka service-requests"| AuthSvc
  AuthSvc -->|"kafka service-replies"| Kafka
  Kafka -->|"kafka service-replies"| AlertSvc
  GoalSvc --> Kafka
  Kafka --> GoalSvc
  
  AuthWorker --> Kafka
  Kafka --> AuthWorker
  AlertWorker --> Kafka
  Kafka --> AlertWorker
  GoalWorker --> Kafka
  Kafka --> GoalWorker
  

  AuthSvc --> PG
  AuthWorker --> PG
  AlertSvc --> PG
  AlertWorker --> PG

```