@root-tag
Feature: The Internet Guinea Pig Website

Background:
 Given User clear browser all

  @WEB-5 @web
  Scenario: WEB-5>>As a user, I can log into the secure area
    Given User go to demo_web apps
    When demoApp/loginPage User fill username with data tomsmith
    And demoApp/loginPage User fill password with data SuperSecretPassword!
    Then demoApp/loginPage User click submit

  @WEB-6 @web
  Scenario: WEB-6>>As a user, I can log into the secure area
    Given demoApp Verify contains text data You logged into a secure area! will be displayed
    Then demoApp Verify contains text data Your username is invalid! will not displayed

  @WEB-7 @web
  Scenario: WEB-7>>As a user, I can't log into the secure area
    Given User go to demo_web apps
    When demoApp/loginPage User fill username with data foobar
    And demoApp/loginPage User fill password with data berfoo
    And demoApp/loginPage User click submit
    Then demoApp Verify contains text data You logged into a secure area! will not displayed
    And demoApp Verify contains text data Your username is invalid! will be displayed

  @WEB-8 @web
  Scenario Outline: WEB-8>>As a user, I can't log into the secure area
    Given User go to demo_web apps
    When demoApp/loginPage User fill username with staticData <username>
    And demoApp/loginPage User fill password with properties <password>
    And demoApp/loginPage User click submit
    Then demoApp Verify contains text translation <verifyText> will be displayed

    Examples:
      | username       | password       | verifyText               |
      | username       | password_login | toast_login_success_text |
      | username_wrong | password_login | toast_login_failed_text  |
