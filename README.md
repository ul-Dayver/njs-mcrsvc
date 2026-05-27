## Architecture

```mermaid
graph LR
  Client(["Client"])

  Gateway["API Gateway"]

  Kafka["Kafka"]

  subgraph Frontend["Frontend"]
    Nuxt
  end

  subgraph Auth["Auth"]
    auth-service["auth-service\nNodeJS\nHTTP | gRPC | Kafka"]
    auth-pg[("PostgreSQL")]
  end

  subgraph Notifications["Notifications"]
    notification-service["notification-service\nNodeJS\nHTTP | gRPC | Kafka"]
    notification-pg[("PostgreSQL")]
  end

  subgraph Donation["Donation"]
    donation-service["donation-service\nNodeJS\nHTTP | gRPC | Kafka"]
    donation-pg[("PostgreSQL")]
  end
  
  Client --> Gateway
  Gateway -->|"HTTP"| Nuxt
  Gateway -->|"HTTP"| auth-service
  Gateway -->|"HTTP"| donation-service
  Gateway -->|"HTTP"| notification-service
  Gateway -->|"WS"| notification-service
  
  donation-service --> donation-pg
  notification-service --> notification-pg
  auth-service --> auth-pg
  
  donation-service -->|"gRPC ValidateToken"| auth-service
  notification-service -->|"gRPC ValidateToken"| auth-service

  auth-service --> Kafka
  Kafka --> auth-service

  notification-service --> Kafka
  Kafka --> notification-service

  donation-service --> Kafka
  Kafka --> donation-service
  
```