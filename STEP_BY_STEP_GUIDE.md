# AegisInvest AI — Easy Step-by-Step Guide (What You Have To Do)

Everything in the code (`src/`, `terraform/`, `ansible/`, `AegisInvest_AI_Presentation.pptx`) is already ready.
Follow these steps in order to deploy on AWS, take all screenshots for your report, and present your project.

---

## Step 1: Push Your Latest Code to GitHub (in Windows PowerShell)

Ansible clones your GitHub repo (`main` branch) onto the AWS server, so push the new `terraform/`, `ansible/`, and `next.config.ts` files first.

Open PowerShell in your project folder (`C:\Users\kajju\OneDrive\Desktop\IIM AI INVEST`) and run:

```powershell
git status
git add .gitignore README.md next.config.ts terraform/ ansible/ AegisInvest_AI_Presentation.pptx STEP_BY_STEP_GUIDE.md
git commit -m "Add Terraform, Ansible deployment files, and project presentation"
git push origin main
```

> **Tip:** Do **not** commit `.env.local` (it is already ignored by `.gitignore` so your API keys stay safe).

---

## Step 2: Open Ubuntu (WSL) on Windows

Ansible only runs on Linux/WSL (not natively on Windows).

1. Open **Windows Terminal** or **Command Prompt** and type:
   ```powershell
   wsl
   ```
   *(If you don't have Ubuntu WSL installed yet, run `wsl --install -d Ubuntu` in PowerShell as Administrator and restart your PC.)*
2. Inside WSL Ubuntu, go to your project folder:
   ```bash
   cd "/mnt/c/Users/kajju/OneDrive/Desktop/IIM AI INVEST"
   ```

---

## Step 3: Install Required Tools Inside Ubuntu (WSL)

Run these commands once inside WSL to install **Terraform**, **Ansible**, **AWS CLI**, and **Node.js 20**:

```bash
# 1. Install Terraform
wget -O- https://apt.releases.hashicorp.com/gpg | sudo gpg --dearmor -o /usr/share/keyrings/hashicorp-archive-keyring.gpg
echo "deb [signed-by=/usr/share/keyrings/hashicorp-archive-keyring.gpg] https://apt.releases.hashicorp.com $(lsb_release -cs) main" | sudo tee /etc/apt/sources.list.d/hashicorp.list
sudo apt update && sudo apt install -y terraform ansible awscli curl

# 2. Install Node.js 20 LTS (if not installed in WSL)
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
```

Verify all 4 tools are installed (📸 **Screenshot for Report Figure 2**):

```bash
terraform -version && ansible --version && aws --version && node -v
```

---

## Step 4: Set Up AWS Credentials & SSH Key (in WSL)

1. **Configure AWS CLI** (use your AWS IAM Access Key, Secret Key, and region `ap-south-1`):
   ```bash
   aws configure
   ```
   - AWS Access Key ID: `<your-access-key>`
   - AWS Secret Access Key: `<your-secret-key>`
   - Default region name: `ap-south-1`
   - Default output format: `json`

2. **Generate your SSH key pair** (press Enter if asked, `-N ""` sets no passphrase):
   ```bash
   mkdir -p ~/.ssh
   ssh-keygen -t rsa -b 4096 -f ~/.ssh/aegis-invest-key -N ""
   chmod 400 ~/.ssh/aegis-invest-key
   ```

---

## Step 5: Create the AWS Server with Terraform (in WSL)

Go to the `terraform` folder and run:

```bash
cd terraform
terraform init
terraform validate
terraform plan
```

📸 **Take Screenshot (Figure 3):** Terminal showing `terraform init` and `terraform plan` (`Plan: 3 to add, 0 to change, 0 to destroy`).

Now create the EC2 instance, security group, and key pair:

```bash
terraform apply
```
*(Type `yes` when asked.)*

📸 **Take Screenshot (Figure 4):** Terminal showing `Apply complete! Resources: 3 added` and the `public_ip` / `app_url` outputs.

Copy the `public_ip` printed at the end (example: `13.233.xx.xx`) — you will need it for the next steps!

Wait about **60 seconds** for the new Ubuntu server to finish booting.

📸 **Take Screenshot (Figure 5):** Open AWS Console → EC2 → Instances in your browser and take a screenshot showing **`AegisInvest-AI-Server`** in **`Running`** state.

Test SSH login manually:

```bash
ssh -i ~/.ssh/aegis-invest-key ubuntu@<EC2_PUBLIC_IP>
```
*(Type `yes` if asked about host authenticity.)*

📸 **Take Screenshot (Figure 6):** Terminal showing the SSH login and Ubuntu welcome banner.  
Then type `exit` to return to your WSL terminal.

---

## Step 6: Deploy the App Using Ansible (in WSL)

1. Go to the `ansible` folder:
   ```bash
   cd ../ansible
   ```

2. Open `inventory.ini` and replace `<EC2_PUBLIC_IP>` with your real EC2 IP from Step 5:
   ```ini
   [aegis_servers]
   app1 ansible_host=YOUR_REAL_EC2_IP ansible_python_interpreter=/usr/bin/python3
   ```

3. Test Ansible connectivity:
   ```bash
   ansible aegis_servers -m ping
   ```
   📸 **Take Screenshot (Figure 7):** Output showing `SUCCESS` and `"ping": "pong"`.

4. Export your API key(s) in WSL (at minimum `GEMINI_API_KEY`; optionally `OPENAI_API_KEY` and `GROQ_API_KEY`):
   ```bash
   export GEMINI_API_KEY="paste_your_gemini_key_here"
   export OPENAI_API_KEY="paste_your_openai_key_here"
   export GROQ_API_KEY="paste_your_groq_key_here"
   ```

5. Check syntax and run the Ansible playbook (**First Run**):
   ```bash
   ansible-playbook playbook.yml --syntax-check
   ansible-playbook playbook.yml
   ```
   *(This installs Node.js 20, Nginx, clones your repo, builds Next.js, starts `aegisinvest.service`, and checks HTTP 200.)*

   📸 **Take Screenshot (Figure 8):** Terminal showing `PLAY RECAP` with `failed=0`.

6. Check that both `aegisinvest` and `nginx` services are running on EC2:
   ```bash
   ssh -i ~/.ssh/aegis-invest-key ubuntu@<EC2_PUBLIC_IP> "sudo systemctl status aegisinvest nginx --no-pager"
   ```
   📸 **Take Screenshot (Figure 9):** Output showing both services `active (running)`.

---

## Step 7: Test the Live Website & AI Pipeline

1. **Test in your Browser:**
   Open `http://<EC2_PUBLIC_IP>` in Chrome/Edge.
   - Enter `Apple` and select `Growth`, then click Analyze.
   - Wait for the 5-node AI pipeline to finish and show the verdict, 12-month chart, 3-year financials, sentiment radar, and chat.

   📸 **Take Screenshot (Figure 10):** Your browser at `http://<EC2_PUBLIC_IP>` showing the completed stock analysis.

2. **Test the CLI Agent Script (in WSL or PowerShell from project root):**
   ```bash
   cd ..
   npx tsx scripts/test-agent.ts "Apple" "Growth"
   ```
   📸 **Take Screenshot (Figure 11):** Terminal output showing the resolved ticker, sentiment, decision, and thesis.

3. **Verify Ansible Idempotency (Second Run):**
   ```bash
   cd ansible
   ansible-playbook playbook.yml
   ```
   📸 **Take Screenshot (Figure 12):** Terminal output of the second run showing **`changed=0`** and **`failed=0`**.

---

## Step 8: Clean Up AWS Resources (IMPORTANT — Avoid Billing!)

Once you have taken all screenshots and verified everything works, destroy the AWS resources so you do not get charged:

```bash
cd ../terraform
terraform destroy
```
*(Type `yes` when asked.)*

📸 **Take Screenshot (Figure 13):** Terminal showing `Destroy complete! Resources: 3 destroyed`.

---

## Step 9: Final Submission & Presentation

1. **Project Report:** Insert Screenshots **Figures 2–13** into your report document where `[Insert screenshot here]` appears.
2. **Presentation (PPT):** Open **`AegisInvest_AI_Presentation.pptx`** in PowerPoint.
   - It has **10 clean slides** covering your Title, Problem Statement, Objectives, Architecture, 5-Node LangGraph + Fallback, Terraform, Ansible, Verification Matrix, Challenges, and Future Scope.
   - Each slide also has **Speaker Notes** at the bottom so you know exactly what to say during your viva/presentation.

---

## Quick Troubleshooting

- **`UNPROTECTED PRIVATE KEY FILE`:** Run `chmod 400 ~/.ssh/aegis-invest-key`.
- **`UNREACHABLE` on `ansible -m ping`:** Wait 60 seconds after `terraform apply` for EC2 SSH to start, and verify the IP in `ansible/inventory.ini`.
- **Browser shows Nginx welcome page instead of AegisInvest:** Re-run `ansible-playbook playbook.yml` (it removes `/etc/nginx/sites-enabled/default` and restarts Nginx).
- **Rate limit (429) during stock research:** Make sure at least one fallback key (`GROQ_API_KEY` or `OPENAI_API_KEY`) is exported alongside `GEMINI_API_KEY` before running `ansible-playbook`.
