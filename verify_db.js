const mysql = require('mysql2/promise');

async function run() {
    try {
        const connection = await mysql.createConnection({
            host: 'localhost',
            user: 'root',
            password: 'Root',
            database: 'newevent'
        });
        const [rows] = await connection.query('SHOW TABLES');
        console.log('Tables in database:');
        console.log(JSON.stringify(rows, null, 2));
        await connection.end();
    } catch (err) {
        console.log(`Error: ${err.message}`);
    }
}

run();
