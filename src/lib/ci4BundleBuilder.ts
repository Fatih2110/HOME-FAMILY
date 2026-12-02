import JSZip from 'jszip';

export async function downloadSqlSchema() {
  const res = await fetch('/api/export/sql');
  if (!res.ok) throw new Error('Gagal mengunduh file SQL');
  const sqlText = await res.text();
  const blob = new Blob([sqlText], { type: 'application/sql;charset=utf-8' });
  triggerDownload(blob, 'home_nexus.sql');
}

export async function downloadCodeIgniter4Zip() {
  const res = await fetch('/api/export/sql');
  if (!res.ok) throw new Error('Gagal mengambil skema SQL');
  const sqlText = await res.text();

  const zip = new JSZip();

  zip.file('database/home_nexus.sql', sqlText);

  zip.file(
    'README_INSTALASI.md',
    `# HOME NEXUS — CodeIgniter 4 + MySQL

Panduan singkat pemasangan di localhost dan cPanel:
1. Buat database MySQL bernama \`home_nexus\` (utf8mb4_unicode_ci).
2. Impor \`database/home_nexus.sql\` melalui phpMyAdmin.
3. Jalankan \`composer install\` pada folder proyek.
4. Salin \`env\` menjadi \`.env\` dan isi kredensial MySQL Anda.
5. Jalankan \`php spark serve\` atau unggah folder \`public/\` ke \`public_html/\` di cPanel.
`
  );

  zip.file(
    'composer.json',
    JSON.stringify(
      {
        name: 'home-nexus/family-management',
        type: 'project',
        description: 'HOME NEXUS Family Management System — CodeIgniter 4 + MySQL',
        require: {
          php: '^8.1',
          'codeigniter4/framework': '^4.5',
        },
        autoload: {
          'psr-4': {
            'App\\': 'app/',
            'Config\\': 'app/Config/',
          },
        },
      },
      null,
      2
    )
  );

  zip.file(
    'env',
    `CI_ENVIRONMENT = production
app.baseURL = 'http://localhost:8080/'

database.default.hostname = localhost
database.default.database = home_nexus
database.default.username = root
database.default.password =
database.default.DBDriver = MySQLi
database.default.DBPrefix =
database.default.port = 3306

security.csrfProtection = 'session'
security.tokenName = 'csrf_test_name'
security.headerName = 'X-CSRF-TOKEN'
`
  );

  zip.file(
    'app/Config/Routes.php',
    `<?php

use CodeIgniter\\Router\\RouteCollection;

/** @var RouteCollection $routes */
$routes->get('/', 'DashboardController::index', ['filter' => 'auth']);

// Autentikasi Keluarga
$routes->get('login', 'AuthController::loginForm');
$routes->post('login', 'AuthController::login');
$routes->get('register', 'AuthController::registerForm');
$routes->post('register', 'AuthController::register');
$routes->post('logout', 'AuthController::logout', ['filter' => 'auth']);

// Modul Keluarga (Terproteksi Session & Isolasi family_id)
$routes->group('', ['filter' => 'auth'], static function ($routes) {
    $routes->get('dashboard', 'DashboardController::index');
    $routes->resource('chores', ['controller' => 'ChoreController']);
    $routes->resource('inventory', ['controller' => 'InventoryController']);
    $routes->resource('shopping', ['controller' => 'ShoppingController']);
    $routes->post('shopping/sync/(:num)', 'ShoppingController::syncToInventory/$1');
    $routes->resource('children', ['controller' => 'ChildController']);
    $routes->post('children/(:num)/measurements', 'ChildController::addMeasurement/$1');
    $routes->post('children/(:num)/logs', 'ChildController::addLog/$1');
    $routes->resource('calendar', ['controller' => 'CalendarController']);
    $routes->resource('finance', ['controller' => 'FinanceController']);
    $routes->get('finance/export/pdf', 'FinanceController::exportPdf');
    $routes->get('finance/export/excel', 'FinanceController::exportExcel');
    $routes->resource('notes', ['controller' => 'NoteController']);
    $routes->get('settings', 'SettingsController::index');
    $routes->post('settings/update', 'SettingsController::update');
    $routes->get('settings/backup', 'SettingsController::backup');
    $routes->post('settings/restore', 'SettingsController::restore');
});
`
  );

  zip.file(
    'app/Filters/AuthFilter.php',
    `<?php

namespace App\\Filters;

use CodeIgniter\\Filters\\FilterInterface;
use CodeIgniter\\HTTP\\RequestInterface;
use CodeIgniter\\HTTP\\ResponseInterface;

class AuthFilter implements FilterInterface
{
    public function before(RequestInterface $request, $arguments = null)
    {
        $session = session();
        if (! $session->get('logged_in') || ! $session->get('family_id')) {
            return redirect()->to('/login')->with('error', 'Silakan masuk terlebih dahulu.');
        }
    }

    public function after(RequestInterface $request, ResponseInterface $response, $arguments = null)
    {
    }
}
`
  );

  zip.file(
    'app/Models/FamilyScopedModel.php',
    `<?php

namespace App\\Models;

use CodeIgniter\\Model;

class FamilyScopedModel extends Model
{
    protected $useTimestamps = true;
    protected $createdField  = 'created_at';
    protected $updatedField  = 'updated_at';

    public function byFamily(int $familyId)
    {
        return $this->where('family_id', $familyId);
    }

    public function findForFamily(int $id, int $familyId)
    {
        return $this->where('id', $id)->where('family_id', $familyId)->first();
    }
}
`
  );

  const models = [
    ['ChoreModel', 'chores', "['family_id','title','description','assignee_id','category','priority','status','due_date','points','is_daily_checklist','completed_at','completed_by']"],
    ['InventoryModel', 'inventory_items', "['family_id','name','category','quantity','unit','storage_location','purchase_date','min_stock']"],
    ['ShoppingModel', 'shopping_items', "['family_id','name','quantity','unit','estimated_price','category','is_purchased','linked_inventory_id','synced_to_inventory','purchased_at']"],
    ['ChildModel', 'children', "['family_id','name','birth_date','gender','photo_data','notes']"],
    ['CalendarModel', 'calendar_events', "['family_id','title','category','event_date','event_time','reminder_minutes','description','is_recurring_yearly']"],
    ['TransactionModel', 'transactions', "['family_id','type','category','source_or_merchant','amount','tx_date','note']"],
    ['BudgetModel', 'budgets', "['family_id','category','month_key','limit_amount']"],
    ['NoteModel', 'notes', "['family_id','title','content','category','is_important','reminder_at','reminder_done']"],
  ];

  for (const [cls, table, fields] of models) {
    zip.file(
      `app/Models/${cls}.php`,
      `<?php

namespace App\\Models;

class ${cls} extends FamilyScopedModel
{
    protected $table         = '${table}';
    protected $primaryKey    = 'id';
    protected $returnType    = 'array';
    protected $allowedFields = ${fields};
}
`
    );
  }

  zip.file(
    'app/Controllers/AuthController.php',
    `<?php

namespace App\\Controllers;

use App\\Controllers\\BaseController;

class AuthController extends BaseController
{
    public function loginForm()
    {
        return view('auth/login');
    }

    public function login()
    {
        $rules = [
            'email'    => 'required|valid_email',
            'password' => 'required|min_length[6]',
        ];
        if (! $this->validate($rules)) {
            return redirect()->back()->withInput()->with('errors', $this->validator->getErrors());
        }

        $db = db_connect();
        $user = $db->table('users')
            ->where('email', $this->request->getPost('email'))
            ->get()
            ->getRowArray();

        if (! $user || ! password_verify((string) $this->request->getPost('password'), $user['password_hash'])) {
            return redirect()->back()->with('error', 'Email atau kata sandi salah.');
        }

        session()->regenerate(true);
        session()->set([
            'logged_in' => true,
            'user_id'   => (int) $user['id'],
            'family_id' => (int) $user['family_id'],
            'user_name' => $user['name'],
            'role'      => $user['role'],
        ]);

        return redirect()->to('/dashboard');
    }

    public function register()
    {
        $rules = [
            'family_name' => 'required|min_length[2]|max_length[120]',
            'name'        => 'required|min_length[2]|max_length[120]',
            'email'       => 'required|valid_email|is_unique[users.email]',
            'password'    => 'required|min_length[8]',
        ];
        if (! $this->validate($rules)) {
            return redirect()->back()->withInput()->with('errors', $this->validator->getErrors());
        }

        $db = db_connect();
        $db->transStart();
        $db->table('families')->insert([
            'name' => $this->request->getPost('family_name'),
            'city' => $this->request->getPost('city') ?: 'Jakarta',
        ]);
        $familyId = $db->insertID();

        $db->table('users')->insert([
            'family_id'     => $familyId,
            'name'          => $this->request->getPost('name'),
            'email'         => $this->request->getPost('email'),
            'password_hash' => password_hash((string) $this->request->getPost('password'), PASSWORD_DEFAULT),
            'role'          => 'admin',
        ]);
        $db->transComplete();

        return redirect()->to('/login')->with('success', 'Registrasi keluarga berhasil. Silakan masuk.');
    }

    public function logout()
    {
        session()->destroy();
        return redirect()->to('/login');
    }
}
`
  );

  zip.file(
    'app/Controllers/DashboardController.php',
    `<?php

namespace App\\Controllers;

use App\\Models\\ChoreModel;
use App\\Models\\TransactionModel;
use App\\Models\\CalendarModel;
use App\\Models\\ShoppingModel;
use App\\Models\\NoteModel;

class DashboardController extends BaseController
{
    public function index()
    {
        $familyId = (int) session()->get('family_id');
        $choreModel = new ChoreModel();
        $txModel = new TransactionModel();
        $calModel = new CalendarModel();
        $shopModel = new ShoppingModel();
        $noteModel = new NoteModel();

        $data = [
            'pending_chores' => $choreModel->byFamily($familyId)->where('status !=', 'selesai')->findAll(),
            'transactions'   => $txModel->byFamily($familyId)->orderBy('tx_date', 'DESC')->findAll(20),
            'events'         => $calModel->byFamily($familyId)->where('event_date >=', date('Y-m-d'))->orderBy('event_date', 'ASC')->findAll(5),
            'shopping'       => $shopModel->byFamily($familyId)->where('is_purchased', 0)->findAll(),
            'importantNotes' => $noteModel->byFamily($familyId)->where('is_important', 1)->findAll(5),
        ];

        return view('dashboard/index', $data);
    }
}
`
  );

  zip.file(
    'public/manifest.json',
    JSON.stringify(
      {
        id: '/',
        name: 'HOME NEXUS',
        short_name: 'HOME NEXUS',
        description: 'Sistem Manajemen Keluarga Modern Terintegrasi',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        theme_color: '#162A45',
        background_color: '#FAF8F5',
        icons: [
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      null,
      2
    )
  );

  zip.file(
    'public/sw.js',
    `const CACHE_NAME = 'home-nexus-v1';
const OFFLINE_ASSETS = ['/', '/manifest.json'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(OFFLINE_ASSETS)));
  self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});
`
  );

  const blob = await zip.generateAsync({ type: 'blob' });
  triggerDownload(blob, 'HOME_NEXUS_CodeIgniter4_MySQL.zip');
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
