// =====================================================
//  PUT THE REAL API ADDRESS HERE (ask your lecturer / LMS)
//  Example: "https://something.com/api/EmployeeApp"
// =====================================================
const API_URL = "https://your-api-domain.com/api/EmployeeApp";

// ---------- variables ----------
let employees = [];
let departments = [];

// ---------- page elements ----------
const form = document.getElementById("employeeForm");
const tableBody = document.getElementById("employeeTable");
const deptSelect = document.getElementById("departmentId");
const desigSelect = document.getElementById("designationId");

// ---------- helper: show a Bootstrap alert ----------
function showAlert(type, message) {
  document.getElementById("alertBox").innerHTML =
    `<div class="alert alert-${type} alert-dismissible fade show">
       ${message}
       <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
     </div>`;
  window.scrollTo(0, 0);
}

// ---------- helper: call the API ----------
// Works if the API returns a plain array / object,
// or the {message, result, data} wrapper from the PDF.
async function callApi(path, method = "GET", body = null) {
  const options = { method: method, headers: { "Content-Type": "application/json" } };
  if (body) options.body = JSON.stringify(body);

  const res = await fetch(API_URL + path, options);
  const text = await res.text();

  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch (e) { json = text; }

  if (!res.ok) throw new Error("Server error " + res.status);

  // wrapper style: { result: true/false, message, data }
  if (json && typeof json === "object" && "result" in json) {
    if (json.result === false) throw new Error(json.message || "Request failed");
    return json.data;
  }
  return json;
}

// ---------- helper: read a value using several possible names ----------
function pick(obj, names, fallback = "") {
  for (const n of names) {
    if (obj[n] !== undefined && obj[n] !== null) return obj[n];
  }
  return fallback;
}

function getEmpId(e)   { return pick(e, ["employeeId", "empId", "id"]); }
function getDeptId(d)  { return pick(d, ["departmentId", "deptId", "id"]); }
function getDeptName(d){ return pick(d, ["departmentName", "deptName", "name"]); }
function getDesId(d)   { return pick(d, ["designationId", "id"]); }
function getDesName(d) { return pick(d, ["designationName", "name"]); }

// =====================================================
//  DEPARTMENTS & DESIGNATIONS
// =====================================================
async function loadDepartments() {
  try {
    const data = await callApi("/GetDepartments");
    departments = Array.isArray(data) ? data : [];

    deptSelect.innerHTML = departments
      .map(d => `<option value="${getDeptId(d)}">${getDeptName(d)}</option>`)
      .join("");

    if (departments.length > 0) {
      await loadDesignations(getDeptId(departments[0]));
    }
  } catch (err) {
    showAlert("danger", "Could not load departments: " + err.message);
  }
}

async function loadDesignations(deptId, selectedId = null) {
  try {
    const data = await callApi("/GetDesignationsByDeptId?deptId=" + deptId);
    const list = Array.isArray(data) ? data : [];

    desigSelect.innerHTML = list
      .map(d => `<option value="${getDesId(d)}">${getDesName(d)}</option>`)
      .join("");

    if (selectedId !== null) desigSelect.value = selectedId;
  } catch (err) {
    showAlert("danger", "Could not load designations: " + err.message);
  }
}

// when department changes, reload designations
deptSelect.addEventListener("change", () => loadDesignations(deptSelect.value));

// =====================================================
//  READ  (show all employees)
// =====================================================
async function loadEmployees() {
  try {
    const data = await callApi("/GetEmployees");
    employees = Array.isArray(data) ? data : [];
    renderTable();
  } catch (err) {
    tableBody.innerHTML = `<tr><td colspan="9" class="text-center text-danger">Could not load employees: ${err.message}</td></tr>`;
  }
}

function updateStats() {
  document.getElementById("statTotal").textContent = employees.length;
  document.getElementById("statDept").textContent = departments.length;

  const total = employees.reduce((sum, e) => sum + (Number(e.salary) || 0), 0);
  const avg = employees.length ? total / employees.length : 0;
  document.getElementById("statSalary").textContent = avg.toLocaleString(undefined, { maximumFractionDigits: 0 });
}

function typeBadge(type) {
  if (!type) return "-";
  let css = "type-part";
  if (type === "Permanent") css = "type-permanent";
  if (type === "Contract") css = "type-contract";
  return `<span class="badge-type ${css}">${type}</span>`;
}

function renderTable() {
  updateStats();
  const search = document.getElementById("searchBox").value.toLowerCase();

  const list = employees.filter(e =>
    String(e.fullName || "").toLowerCase().includes(search) ||
    String(e.email || "").toLowerCase().includes(search)
  );

  if (list.length === 0) {
    tableBody.innerHTML = `<tr><td colspan="9" class="text-center">No employees found</td></tr>`;
    return;
  }

  tableBody.innerHTML = list.map((e, index) => {
    const id = getEmpId(e);

    // department name: use name from API, or look it up from the list
    let deptName = pick(e, ["departmentName", "deptName"], "");
    if (!deptName) {
      const d = departments.find(d => getDeptId(d) == e.departmentId);
      deptName = d ? getDeptName(d) : e.departmentId;
    }
    const desName = pick(e, ["designationName"], e.designationId);

    return `
      <tr>
        <td>${index + 1}</td>
        <td><span class="avatar">${String(e.fullName || "?").charAt(0).toUpperCase()}</span>${e.fullName}</td>
        <td>${e.email}</td>
        <td>${e.phone || "-"}</td>
        <td>${deptName ?? "-"}</td>
        <td>${desName ?? "-"}</td>
        <td>${typeBadge(e.employeeType)}</td>
        <td>${e.salary ?? "-"}</td>
        <td>
          <button class="btn btn-edit btn-sm" onclick="editEmployee(${id})">Edit</button>
          <button class="btn btn-del btn-sm" onclick="deleteEmployee(${id})">Delete</button>
        </td>
      </tr>`;
  }).join("");
}

document.getElementById("searchBox").addEventListener("input", renderTable);

// =====================================================
//  CREATE & UPDATE  (form submit)
// =====================================================
form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const id = document.getElementById("employeeId").value;

  const employee = {
    fullName: document.getElementById("fullName").value.trim(),
    email: document.getElementById("email").value.trim(),
    phone: document.getElementById("phone").value.trim(),
    gender: document.getElementById("gender").value,
    dateOfJoining: document.getElementById("dateOfJoining").value || null,
    departmentId: Number(deptSelect.value),
    designationId: Number(desigSelect.value),
    employeeType: document.getElementById("employeeType").value,
    salary: Number(document.getElementById("salary").value) || 0
  };

  try {
    if (id) {
      // UPDATE
      await callApi("/UpdateEmployee?id=" + id, "PUT", employee);
      showAlert("success", "Employee updated successfully!");
    } else {
      // CREATE
      await callApi("/CreateEmployee", "POST", employee);
      showAlert("success", "Employee added successfully!");
    }
    resetForm();
    loadEmployees();
  } catch (err) {
    showAlert("danger", "Save failed: " + err.message);
  }
});

// =====================================================
//  EDIT  (fill the form with the employee's data)
// =====================================================
async function editEmployee(id) {
  const e = employees.find(emp => getEmpId(emp) == id);
  if (!e) return;

  document.getElementById("employeeId").value = id;
  document.getElementById("fullName").value = e.fullName || "";
  document.getElementById("email").value = e.email || "";
  document.getElementById("phone").value = e.phone || "";
  document.getElementById("gender").value = e.gender || "Male";
  document.getElementById("dateOfJoining").value = e.dateOfJoining ? e.dateOfJoining.substring(0, 10) : "";
  document.getElementById("employeeType").value = e.employeeType || "Permanent";
  document.getElementById("salary").value = e.salary ?? "";

  deptSelect.value = e.departmentId;
  await loadDesignations(e.departmentId, e.designationId);

  document.getElementById("formTitle").textContent = "Edit Employee";
  document.getElementById("saveBtn").textContent = "Update Employee";
  window.scrollTo(0, 0);
}

// =====================================================
//  DELETE
// =====================================================
async function deleteEmployee(id) {
  if (!confirm("Are you sure you want to delete this employee?")) return;

  try {
    await callApi("/DeleteEmployee?id=" + id, "DELETE");
    showAlert("success", "Employee deleted.");
    loadEmployees();
  } catch (err) {
    showAlert("danger", "Delete failed: " + err.message);
  }
}

// =====================================================
//  RESET FORM
// =====================================================
function resetForm() {
  form.reset();
  document.getElementById("employeeId").value = "";
  document.getElementById("formTitle").textContent = "Add New Employee";
  document.getElementById("saveBtn").textContent = "Save Employee";
  if (departments.length > 0) loadDesignations(deptSelect.value);
}

document.getElementById("cancelBtn").addEventListener("click", resetForm);

// =====================================================
//  START
// =====================================================
async function startApp() {
  await loadDepartments();
  await loadEmployees();
}

startApp();
