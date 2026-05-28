// 全局变量
let currentUser = null;
let currentToken = null;
let currentMonth = new Date().toISOString().slice(0, 7); // YYYY-MM格式
let monthsData = {};
let weeksData = {};

// 初始化
document.addEventListener('DOMContentLoaded', function() {
    // 动态加载用户中心脚本
    const script = document.createElement('script');
    script.src = 'http://localhost:5001/fly_user_center/static/js/third_party/fast_login_lib.js';
    script.onload = function() {
        initApp();
    };
    document.head.appendChild(script);
});

function initApp() {
    // 初始化用户中心
    FastLogin.init({
        position: 'right',
        fly_user_center_url: 'http://localhost:5001'
    });

    // 检查登录状态
    if (!FastLogin.getUser()) {
        alert('请先登录');
        window.location.href = '/';
        return;
    }

    currentUser = FastLogin.getUser();
    currentToken = FastLogin.getToken();
    document.getElementById('username').textContent = currentUser.username;

    // 加载数据
    loadCurrentMonthData();
    loadWeekPlans();

    // 设置当前月份显示
    updateMonthDisplay();
}

// 更新月份显示
function updateMonthDisplay() {
    const [year, month] = currentMonth.split('-');
    document.getElementById('currentMonthDisplay').textContent = `${year}年${parseInt(month)}月`;
}

// 切换月份
function changeMonth(direction) {
    const date = new Date(currentMonth + '-01');
    date.setMonth(date.getMonth() + direction);
    currentMonth = date.toISOString().slice(0, 7);
    updateMonthDisplay();
    loadCurrentMonthData();
    loadWeekPlans();
}

// 加载当前月份数据
async function loadCurrentMonthData() {
    try {
        const response = await fetch(`/fly_month_plan/api/months?month_id=${currentMonth}`, {
            headers: {
                'Authorization': `Bearer ${currentToken}`
            }
        });
        
        const result = await response.json();
        if (result.code === 200 && result.data) {
            document.getElementById('monthDescription').value = result.data.description || '';
            document.getElementById('monthCompletion').value = result.data.completion_record || '';
        } else {
            document.getElementById('monthDescription').value = '';
            document.getElementById('monthCompletion').value = '';
        }
    } catch (error) {
        console.error('加载月计划失败:', error);
    }
}

// 保存月计划描述
async function saveMonthDescription() {
    const description = document.getElementById('monthDescription').value;
    
    try {
        const response = await fetch('/fly_month_plan/api/months', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${currentToken}`
            },
            body: JSON.stringify({
                month_id: currentMonth,
                description: description
            })
        });
        
        const result = await response.json();
        if (result.code === 200) {
            showToast('月计划保存成功', 'success');
        } else {
            showToast('保存失败: ' + result.message, 'error');
        }
    } catch (error) {
        showToast('保存失败: 网络错误', 'error');
    }
}

// 保存月计划完成记录
async function saveMonthCompletion() {
    const completion = document.getElementById('monthCompletion').value;
    
    try {
        const response = await fetch(`/fly_month_plan/api/months/${currentMonth}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${currentToken}`
            },
            body: JSON.stringify({
                completion_record: completion
            })
        });
        
        const result = await response.json();
        if (result.code === 200) {
            showToast('完成记录保存成功', 'success');
        } else {
            showToast('保存失败: ' + result.message, 'error');
        }
    } catch (error) {
        showToast('保存失败: 网络错误', 'error');
    }
}

// 加载周计划
async function loadWeekPlans() {
    try {
        const response = await fetch(`/fly_month_plan/api/weeks?month_id=${currentMonth}`, {
            headers: {
                'Authorization': `Bearer ${currentToken}`
            }
        });
        
        const result = await response.json();
        if (result.code === 200) {
            renderWeekPlans(result.data);
        }
    } catch (error) {
        console.error('加载周计划失败:', error);
    }
}

// 渲染周计划
function renderWeekPlans(weeks) {
    const container = document.getElementById('weekPlansContainer');
    container.innerHTML = '';
    
    if (Object.keys(weeks).length === 0) {
        container.innerHTML = '<p class="text-muted text-center">本月暂无周计划</p>';
        return;
    }
    
    Object.values(weeks).forEach(week => {
        const weekCard = createWeekCard(week);
        container.appendChild(weekCard);
    });
}

// 创建周计划卡片
function createWeekCard(week) {
    const card = document.createElement('div');
    card.className = 'card week-card mb-3';
    card.dataset.weekId = week.id;
    
    let checklistHtml = '';
    if (week.checklist && week.checklist.length > 0) {
        week.checklist.forEach((item, index) => {
            const checked = item.completed ? 'checked' : '';
            const textClass = item.completed ? 'completed-task' : '';
            checklistHtml += `
                <div class="checklist-item">
                    <input type="checkbox" ${checked} onchange="toggleChecklistItem('${week.id}', ${index}, this.checked)">
                    <span class="${textClass}">${item.text}</span>
                </div>
            `;
        });
    }
    
    card.innerHTML = `
        <div class="card-body">
            <div class="d-flex justify-content-between align-items-start mb-3">
                <div>
                    <h6 class="card-title">${week.description || '无描述'}</h6>
                    <small class="text-muted">创建时间: ${new Date(week.created_at).toLocaleString()}</small>
                </div>
                <div>
                    <button class="btn btn-sm btn-outline-primary me-1" onclick="editWeekPlan('${week.id}')">编辑</button>
                    <button class="btn btn-sm btn-outline-danger" onclick="deleteWeekPlan('${week.id}')">删除</button>
                </div>
            </div>
            <div class="mb-3">
                <strong>任务清单:</strong>
                <div>${checklistHtml || '<p class="text-muted">暂无任务</p>'}</div>
            </div>
            <div class="form-check">
                <input class="form-check-input" type="checkbox" id="weekComplete-${week.id}" 
                       ${week.completed ? 'checked' : ''} onchange="toggleWeekComplete('${week.id}', this.checked)">
                <label class="form-check-label" for="weekComplete-${week.id}">
                    本周计划已完成
                </label>
            </div>
        </div>
    `;
    
    return card;
}

// 添加周计划
function addWeekPlan() {
    document.getElementById('weekDescription').value = '';
    document.getElementById('checklistContainer').innerHTML = `
        <div class="input-group mb-2">
            <input type="text" class="form-control checklist-item-input" placeholder="任务内容">
            <button class="btn btn-outline-danger" type="button" onclick="removeChecklistItem(this)">删除</button>
        </div>
    `;
    
    const modal = new coreui.Modal(document.getElementById('addWeekModal'));
    modal.show();
}

// 添加任务项
function addChecklistItem() {
    const container = document.getElementById('checklistContainer');
    const div = document.createElement('div');
    div.className = 'input-group mb-2';
    div.innerHTML = `
        <input type="text" class="form-control checklist-item-input" placeholder="任务内容">
        <button class="btn btn-outline-danger" type="button" onclick="removeChecklistItem(this)">删除</button>
    `;
    container.appendChild(div);
}

// 删除任务项
function removeChecklistItem(button) {
    button.closest('.input-group').remove();
}

// 保存周计划
async function saveWeekPlan() {
    const description = document.getElementById('weekDescription').value;
    const checklistInputs = document.querySelectorAll('.checklist-item-input');
    const checklist = Array.from(checklistInputs)
        .filter(input => input.value.trim())
        .map(input => ({ text: input.value.trim(), completed: false }));
    
    if (!description.trim()) {
        showToast('请输入周计划描述', 'error');
        return;
    }
    
    try {
        const response = await fetch('/fly_month_plan/api/weeks', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${currentToken}`
            },
            body: JSON.stringify({
                month_id: currentMonth,
                description: description,
                checklist: checklist,
                completed: false
            })
        });
        
        const result = await response.json();
        if (result.code === 200) {
            showToast('周计划添加成功', 'success');
            const modal = coreui.Modal.getInstance(document.getElementById('addWeekModal'));
            modal.hide();
            loadWeekPlans();
        } else {
            showToast('添加失败: ' + result.message, 'error');
        }
    } catch (error) {
        showToast('添加失败: 网络错误', 'error');
    }
}

// 编辑周计划
function editWeekPlan(weekId) {
    // 获取周计划数据
    fetch(`/fly_month_plan/api/weeks?week_id=${weekId}`, {
        headers: {
            'Authorization': `Bearer ${currentToken}`
        }
    })
    .then(response => response.json())
    .then(result => {
        if (result.code === 200) {
            const week = result.data;
            document.getElementById('weekDescription').value = week.description;
            
            // 填充任务清单
            const container = document.getElementById('checklistContainer');
            container.innerHTML = '';
            
            if (week.checklist && week.checklist.length > 0) {
                week.checklist.forEach(item => {
                    const div = document.createElement('div');
                    div.className = 'input-group mb-2';
                    div.innerHTML = `
                        <input type="text" class="form-control checklist-item-input" value="${item.text}" placeholder="任务内容">
                        <button class="btn btn-outline-danger" type="button" onclick="removeChecklistItem(this)">删除</button>
                    `;
                    container.appendChild(div);
                });
            } else {
                addChecklistItem();
            }
            
            // 修改保存按钮为更新
            const saveButton = document.querySelector('#addWeekModal .btn-primary');
            saveButton.textContent = '更新';
            saveButton.onclick = () => updateWeekPlan(weekId);
            
            const modal = new coreui.Modal(document.getElementById('addWeekModal'));
            modal.show();
        }
    });
}

// 更新周计划
async function updateWeekPlan(weekId) {
    const description = document.getElementById('weekDescription').value;
    const checklistInputs = document.querySelectorAll('.checklist-item-input');
    const checklist = Array.from(checklistInputs)
        .filter(input => input.value.trim())
        .map(input => ({ text: input.value.trim(), completed: false }));
    
    try {
        const response = await fetch(`/fly_month_plan/api/weeks/${weekId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${currentToken}`
            },
            body: JSON.stringify({
                description: description,
                checklist: checklist
            })
        });
        
        const result = await response.json();
        if (result.code === 200) {
            showToast('周计划更新成功', 'success');
            const modal = coreui.Modal.getInstance(document.getElementById('addWeekModal'));
            modal.hide();
            loadWeekPlans();
        } else {
            showToast('更新失败: ' + result.message, 'error');
        }
    } catch (error) {
        showToast('更新失败: 网络错误', 'error');
    }
}

// 删除周计划
async function deleteWeekPlan(weekId) {
    if (!confirm('确定要删除这个周计划吗？')) {
        return;
    }
    
    try {
        const response = await fetch(`/fly_month_plan/api/weeks/${weekId}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${currentToken}`
            }
        });
        
        const result = await response.json();
        if (result.code === 200) {
            showToast('周计划删除成功', 'success');
            loadWeekPlans();
        } else {
            showToast('删除失败: ' + result.message, 'error');
        }
    } catch (error) {
        showToast('删除失败: 网络错误', 'error');
    }
}

// 切换任务项完成状态
async function toggleChecklistItem(weekId, itemIndex, completed) {
    try {
        const response = await fetch(`/fly_month_plan/api/weeks/${weekId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${currentToken}`
            },
            body: JSON.stringify({
                checklist: weeksData[weekId]?.checklist || []
            })
        });
        
        loadWeekPlans();
    } catch (error) {
        console.error('更新任务状态失败:', error);
    }
}

// 切换周计划完成状态
async function toggleWeekComplete(weekId, completed) {
    try {
        const response = await fetch(`/fly_month_plan/api/weeks/${weekId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${currentToken}`
            },
            body: JSON.stringify({
                completed: completed
            })
        });
        
        const result = await response.json();
        if (result.code === 200) {
            showToast(completed ? '标记为已完成' : '取消完成标记', 'success');
        }
    } catch (error) {
        console.error('更新周计划状态失败:', error);
    }
}

// 退出登录
function logout() {
    if (confirm('确定要退出登录吗？')) {
        FastLogin.logout();
        window.location.href = '/';
    }
}

// 显示提示消息
function showToast(message, type = 'info') {
    const toastContainer = document.createElement('div');
    toastContainer.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        z-index: 9999;
    `;
    
    const alertClass = type === 'success' ? 'alert-success' : 
                      type === 'error' ? 'alert-danger' : 'alert-info';
    
    toastContainer.innerHTML = `
        <div class="alert ${alertClass} alert-dismissible fade show" role="alert">
            ${message}
            <button type="button" class="btn-close" data-coreui-dismiss="alert"></button>
        </div>
    `;
    
    document.body.appendChild(toastContainer);
    
    setTimeout(() => {
        if (toastContainer.parentNode) {
            toastContainer.parentNode.removeChild(toastContainer);
        }
    }, 3000);
}

// 监听模态框隐藏事件，重置保存按钮
const addWeekModal = document.getElementById('addWeekModal');
addWeekModal.addEventListener('hidden.coreui.modal', function () {
    const saveButton = document.querySelector('#addWeekModal .btn-primary');
    saveButton.textContent = '保存';
    saveButton.onclick = saveWeekPlan;
});