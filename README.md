\# 🧁 PatisserieOS



\### Smart SaaS Management Platform for the Tunisian Pastry Industry



PatisserieOS is a SaaS platform designed to support the digital transformation of pastry businesses in Tunisia. Its goal is to centralize business operations through a modern web and mobile ecosystem.



The project aims to provide a scalable, secure and multi-tenant architecture adapted to the needs of pastry shops and their teams.



> 🚧 \*\*Project status:\*\* Under active development.



\---



\## 🎯 Project Objectives



\- Digitalize pastry business operations.

\- Provide centralized management for business activities.

\- Support multiple businesses and organizational structures.

\- Build a secure, scalable and maintainable SaaS architecture.

\- Offer web and mobile access to the platform.



\## 🛠️ Technology Stack



| Layer           | Technologies                          |

| --------------- | ------------------------------------- |

| Backend         | Python, Django, Django REST Framework |

| Web Frontend    | React, JavaScript                     |

| Mobile          | React Native                          |

| Database        | MySQL                                 |

| API             | REST API                              |

| Version Control | Git, GitHub                           |



\## 🏗️ Architecture



PatisserieOS is designed around a modular architecture:



```text

PatisserieOS/

│

├── backend/

│   ├── apps/

│   │   ├── core/

│   │   ├── accounts/

│   │   ├── permissions/

│   │   ├── tenants/

│   │   └── ...

│   ├── config/

│   └── manage.py

│

├── frontend/

│   └── ...

│

├── mobile/

│   └── ...

│

├── .gitignore

└── README.md

```



\*The directory structure may evolve as development progresses.\*



\## 🔐 Key Engineering Principles



\- Multi-tenant architecture.

\- Role-Based Access Control (RBAC).

\- API-driven development.

\- Separation of concerns.

\- Reusable and modular components.

\- Security and data protection.

\- Scalable application architecture.



\## 🚀 Getting Started



\### Prerequisites



\- Python 3.11+

\- Node.js and npm

\- MySQL

\- Git



\### 1. Clone the repository



```bash

git clone https://github.com/Mezni-Yacin/PatisserieOS.git

cd PatisserieOS

```



\### 2. Backend setup



```bash

cd backend

python -m venv venv

```



Activate the environment on Windows:



```powershell

venv\\Scripts\\Activate.ps1

```



Install dependencies:



```bash

pip install -r requirements.txt

```



Configure your environment variables using the provided `.env.example` file, then apply migrations:



```bash

python manage.py migrate

python manage.py runserver

```



\### 3. Frontend setup



```bash

cd frontend

npm install

npm run dev

```



\*Database credentials and environment-specific settings must be configured locally before running the application.\*



\## 🗺️ Development Roadmap



\- \[ ] Core application architecture

\- \[ ] Authentication and user management

\- \[ ] Multi-tenant management

\- \[ ] Role-Based Access Control

\- \[ ] Business and branch management

\- \[ ] Product and inventory management

\- \[ ] Sales and order management

\- \[ ] Web application development

\- \[ ] Mobile application development

\- \[ ] Testing and deployment



\## 🔒 Security



Sensitive information such as database credentials, API keys and secret keys must never be committed to the repository.



\## 👨‍💻 Author



\*\*Yacin Mezni\*\*



Software Engineer | Full Stack Development | Cybersecurity \& Network Engineering



\- GitHub: \[@Mezni-Yacin](https://github.com/Mezni-Yacin)

\- LinkedIn: \[Yacin Mezni](https://www.linkedin.com/in/yacin-mezni-20b572438/)



\---



⭐ If you find this project interesting, feel free to follow its development.



