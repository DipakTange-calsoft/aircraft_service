# Aircraft Fleet Service: deploy to ECS (Fargate)

## React frontend

In the `AircraftService_FE` folder:

    npm install
    npm run dev

Open http://localhost:5173. Keep the Go API running on port 8080; Vite proxies
`/api` requests to `http://localhost:8080`.

To connect the production build to another API URL:

    VITE_API_URL=https://your-api-host npm run build

## Docker file structure

```text
aircraft-service/
├── main.go
├── go.mod
├── Dockerfile                 # Go API image
├── docker-compose.yaml        # Runs API and React together
├── .dockerignore
└── AircraftService_FE/
    ├── src/
    ├── package.json
    ├── Dockerfile             # React build + Nginx image
    ├── nginx.conf             # Serves React and proxies /api
    └── .dockerignore
```

Build and run both services locally:

```powershell
docker compose up --build
```

Open the React UI at `http://localhost:5173`. The API is available at
`http://localhost:8080`, and Docker Compose routes `/api/*` requests from
Nginx to the `aircraft-api` container.

Build or run each image separately:

```powershell
docker build -t aircraft-service-api .
docker run --name aircraft-api -p 8080:8080 aircraft-service-api

cd AircraftService_FE
docker build --build-arg VITE_API_URL=/api -t aircraft-service-web .
docker run --name aircraft-web -p 5173:80 aircraft-service-web
```

Needs Docker Desktop, AWS CLI (`aws configure`) and an AWS account.
Replace ACCOUNT_ID below. Region used: ap-south-1 (Mumbai).

## 1. Run locally (PowerShell)
    docker build --platform linux/amd64 -t aircraft-service .
    docker run -p 8080:8080 aircraft-service
Open http://localhost:8080/aircraft

Add an aircraft:

    Invoke-RestMethod -Method Post -Uri http://localhost:8080/aircraft -ContentType application/json -Body '{"registration":"VT-NEW","model":"ATR72","status":"active"}'

## 2. Push to ECR
Console: ECR > Create repository > name `aircraft-service`. Then:

    aws ecr get-login-password --region ap-south-1 | docker login --username AWS --password-stdin ACCOUNT_ID.dkr.ecr.ap-south-1.amazonaws.com
    docker tag aircraft-service:latest ACCOUNT_ID.dkr.ecr.ap-south-1.amazonaws.com/aircraft-service:latest
    docker push ACCOUNT_ID.dkr.ecr.ap-south-1.amazonaws.com/aircraft-service:latest

## 3. Cluster
ECS > Clusters > Create cluster > name `aircraft-cluster`, infrastructure AWS Fargate.

## 4. Task definition
ECS > Task definitions > Create new:
- Family `aircraft-task`, launch type Fargate, Linux/X86_64
- CPU 0.25 vCPU, memory 0.5 GB
- Task execution role: `ecsTaskExecutionRole` (or let the console create it)
- Container name `aircraft-service`, image = the ECR image URI
- Container port 8080 (TCP), keep CloudWatch logging on

## 5. Service
Open the cluster > Services > Create:
- Task definition `aircraft-task`, service name `aircraft-svc`, desired tasks 1
- Networking: default VPC, public subnets, **Public IP: on**
- Security group: new, inbound Custom TCP 8080 from **My IP** (POST has no authentication)

## 6. Test
Service > Tasks > open the running task > copy Public IP:

    http://PUBLIC_IP:8080/health
    http://PUBLIC_IP:8080/aircraft

## Troubleshooting
- CannotPullContainerError: check image URI, public IP, execution role
- Timeout in browser: check the security group rule and your current IP
- "exec format error": rebuild with `--platform linux/amd64`
- Other crashes: see the task's Logs tab

## Clean up (avoid charges)
Delete the service, then the cluster, then the ECR repository and the CloudWatch log group.

## Limits
Data is in memory: it resets on restart and isn't shared between tasks, so keep 1 task.
The public IP changes when the task is replaced; add a load balancer for a fixed address.
