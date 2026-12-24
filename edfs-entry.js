if (/(?:^|[?#&])(access_token|refresh_token|error_description|code|token_hash|error)=/.test(location.search+location.hash)){
location.replace('/account.html'+location.search+location.hash)
}
